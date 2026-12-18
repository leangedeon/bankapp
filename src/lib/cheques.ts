import "server-only";
import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";
import { hoyISO } from "@/lib/movimientos/labels";
import { MovimientoError, movimientoConAcceso, whereAcceso } from "@/lib/movimientos/service";
import type { Prisma } from "@/generated/prisma/client";

/** Días que tiene un cheque para presentarse después de su fecha de pago. */
export const DIAS_PLAZO_CHEQUE = 30;
/** A partir de cuántos días restantes se marca "por vencer". */
export const DIAS_ALERTA = 7;

const DIA_MS = 86_400_000;

export function vencimiento(fechaPagoOriginal: Date) {
  return new Date(fechaPagoOriginal.getTime() + DIAS_PLAZO_CHEQUE * DIA_MS);
}

/** Días desde hoy (Argentina) hasta la fecha dada; negativo si ya pasó. */
export function diasHasta(fecha: Date) {
  const hoy = new Date(`${hoyISO()}T00:00:00Z`);
  return Math.round((fecha.getTime() - hoy.getTime()) / DIA_MS);
}

export type Alerta = "vencido" | "por_vencer" | null;

export function alertaCheque(fechaPagoOriginal: Date | null): Alerta {
  if (!fechaPagoOriginal) return null;
  const d = diasHasta(vencimiento(fechaPagoOriginal));
  if (d < 0) return "vencido";
  if (d <= DIAS_ALERTA) return "por_vencer";
  return null;
}

/** Cheques en cartera (no imputados), sin contar movimientos rechazados. */
export async function whereCartera(user: SessionUser): Promise<Prisma.MovimientoWhereInput> {
  return {
    ...(await whereAcceso(user)),
    medioPago: "CHEQUE",
    chequeEstado: "PENDIENTE",
    estadoControl: { not: "RECHAZADO" },
  };
}

export type ResumenSociedad = {
  sociedadId: number;
  sociedad: string;
  recibidos: { cantidad: number; ARS: number; USD: number };
  emitidos: { cantidad: number; ARS: number; USD: number };
  vencidos: number;
};

/** Cantidad e importe de cheques en cartera por sociedad (lo usa también el tablero). */
export async function resumenCartera(user: SessionUser): Promise<ResumenSociedad[]> {
  const cheques = await db.movimiento.findMany({
    where: await whereCartera(user),
    select: {
      tipo: true,
      importe: true,
      fechaPagoOriginal: true,
      cuentaMoneda: { select: { moneda: true, cuentaBancaria: { select: { sociedad: { select: { id: true, nombre: true } } } } } },
    },
  });
  const porSociedad = new Map<number, ResumenSociedad>();
  for (const c of cheques) {
    const s = c.cuentaMoneda.cuentaBancaria.sociedad;
    const r =
      porSociedad.get(s.id) ??
      { sociedadId: s.id, sociedad: s.nombre, recibidos: { cantidad: 0, ARS: 0, USD: 0 }, emitidos: { cantidad: 0, ARS: 0, USD: 0 }, vencidos: 0 };
    const grupo = c.tipo === "INGRESO" ? r.recibidos : r.emitidos;
    grupo.cantidad++;
    grupo[c.cuentaMoneda.moneda] += Number(c.importe);
    if (alertaCheque(c.fechaPagoOriginal) === "vencido") r.vencidos++;
    porSociedad.set(s.id, r);
  }
  return [...porSociedad.values()].sort((a, b) => a.sociedad.localeCompare(b.sociedad));
}

async function chequeConAcceso(user: SessionUser, id: number) {
  const m = await movimientoConAcceso(user, id);
  if (m.medioPago !== "CHEQUE") throw new MovimientoError("El movimiento no es un cheque.");
  if (m.estadoControl === "RECHAZADO") throw new MovimientoError("El movimiento está rechazado.");
  return m;
}

function validarFecha(fecha: Date, original: Date | null) {
  if (original && fecha < original) {
    throw new MovimientoError("La fecha no puede ser anterior a la fecha de pago original del cheque.");
  }
}

/** Marca el cheque como imputado en la cuenta, con la fecha real del extracto. */
export async function imputarCheque(user: SessionUser, id: number, fecha: Date) {
  const m = await chequeConAcceso(user, id);
  if (m.chequeEstado !== "PENDIENTE") throw new MovimientoError("Solo se imputan cheques en cartera.");
  validarFecha(fecha, m.fechaPagoOriginal);
  const datos = { chequeEstado: "IMPUTADO" as const, fechaPagoEfectiva: fecha };
  const cambios = diff(m, datos);
  await db.$transaction(async (tx) => {
    await tx.movimiento.update({ where: { id }, data: datos });
    await tx.movimientoHistorial.create({ data: { movimientoId: id, usuarioId: user.id, accion: "CHEQUE_IMPUTADO", cambios } });
    await audit({ usuarioId: user.id, accion: "cheque.imputar", entidad: "movimiento", entidadId: id, detalle: cambios }, tx);
  });
}

/** Cambia la fecha de pago efectiva prevista de un cheque todavía en cartera. */
export async function reprogramarCheque(user: SessionUser, id: number, fecha: Date, motivo?: string | null) {
  const m = await chequeConAcceso(user, id);
  if (m.chequeEstado !== "PENDIENTE") throw new MovimientoError("Solo se reprograman cheques en cartera.");
  validarFecha(fecha, m.fechaPagoOriginal);
  const cambios = diff(m, { fechaPagoEfectiva: fecha });
  if (Object.keys(cambios).length === 0) return;
  await db.$transaction(async (tx) => {
    await tx.movimiento.update({ where: { id }, data: { fechaPagoEfectiva: fecha } });
    await tx.movimientoHistorial.create({
      data: { movimientoId: id, usuarioId: user.id, accion: "CHEQUE_REPROGRAMADO", cambios, comentario: motivo || null },
    });
    await audit(
      { usuarioId: user.id, accion: "cheque.reprogramar", entidad: "movimiento", entidadId: id, detalle: { ...cambios, ...(motivo ? { motivo } : {}) } },
      tx,
    );
  });
}

/** Deshace una imputación o un rechazo (vuelve a cartera, conservando la fecha efectiva). */
export async function volverACartera(user: SessionUser, id: number) {
  const m = await chequeConAcceso(user, id);
  if (m.chequeEstado === "PENDIENTE") throw new MovimientoError("El cheque ya está en cartera.");
  const datos = { chequeEstado: "PENDIENTE" as const, chequeRechazadoEn: null, chequeMotivo: null };
  const cambios = diff(m, datos);
  await db.$transaction(async (tx) => {
    await tx.movimiento.update({ where: { id }, data: datos });
    await tx.movimientoHistorial.create({ data: { movimientoId: id, usuarioId: user.id, accion: "CHEQUE_A_CARTERA", cambios } });
    await audit({ usuarioId: user.id, accion: "cheque.volver_a_cartera", entidad: "movimiento", entidadId: id, detalle: cambios }, tx);
  });
}

/**
 * Marca el cheque como rechazado (sin fondos, defectos formales, etc.).
 * Deja de contar en saldos, proyecciones y consultas. Si estaba conciliado
 * con un extracto, primero hay que deshacer la conciliación.
 */
export async function rechazarCheque(user: SessionUser, id: number, fecha: Date, motivo: string) {
  const m = await chequeConAcceso(user, id);
  if (m.chequeEstado === "RECHAZADO") throw new MovimientoError("El cheque ya está rechazado.");
  if (m.estadoConciliacion === "CONCILIADO") {
    throw new MovimientoError("El cheque está conciliado con un extracto: deshacé la conciliación antes de rechazarlo.");
  }
  if (!motivo.trim()) throw new MovimientoError("Indicá el motivo del rechazo.");
  const datos = { chequeEstado: "RECHAZADO" as const, chequeRechazadoEn: fecha, chequeMotivo: motivo.trim() };
  const cambios = diff(m, datos);
  await db.$transaction(async (tx) => {
    await tx.movimiento.update({ where: { id }, data: datos });
    await tx.movimientoHistorial.create({ data: { movimientoId: id, usuarioId: user.id, accion: "CHEQUE_RECHAZADO", cambios, comentario: motivo.trim() } });
    await audit({ usuarioId: user.id, accion: "cheque.rechazar", entidad: "movimiento", entidadId: id, detalle: cambios }, tx);
  });
}
