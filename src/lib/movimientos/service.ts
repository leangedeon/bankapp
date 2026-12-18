import "server-only";
import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import { cuentasMonedaPermitidas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";
import type { Movimiento, Prisma } from "@/generated/prisma/client";
import type { MovimientoInput } from "./schema";
import { MEDIOS_SIN_COMPROBANTE } from "./labels";

export class MovimientoError extends Error {}

/** Filtro Prisma que restringe a las cuentas del usuario. */
export async function whereAcceso(user: SessionUser): Promise<Prisma.MovimientoWhereInput> {
  const permitidas = await cuentasMonedaPermitidas(user);
  return permitidas ? { cuentaMonedaId: { in: permitidas } } : {};
}

/** Carga un movimiento verificando que el usuario tenga acceso a su cuenta. */
export async function movimientoConAcceso(user: SessionUser, id: number) {
  const mov = await db.movimiento.findFirst({ where: { id, ...(await whereAcceso(user)) } });
  if (!mov) throw new MovimientoError("Movimiento inexistente o sin acceso.");
  return mov;
}

async function validarReferencias(
  user: SessionUser,
  input: MovimientoInput,
  actual?: Pick<Movimiento, "cuentaMonedaId" | "cuentaContableId">,
) {
  const permitidas = await cuentasMonedaPermitidas(user);
  if (permitidas && !permitidas.includes(input.cuentaMonedaId!)) {
    throw new MovimientoError("No tenés acceso a la cuenta elegida.");
  }
  const [cm, cc] = await Promise.all([
    db.cuentaMoneda.findUnique({ where: { id: input.cuentaMonedaId! }, include: { cuentaBancaria: { include: { sociedad: true } } } }),
    db.cuentaContable.findUnique({ where: { id: input.cuentaContableId! } }),
  ]);
  // Se permite mantener una cuenta inactiva que ya tenía el movimiento.
  const cuentaActiva = cm && cm.activa && cm.cuentaBancaria.activa && cm.cuentaBancaria.sociedad.activa;
  if (!cm || (!cuentaActiva && actual?.cuentaMonedaId !== cm.id)) throw new MovimientoError("La cuenta elegida no está activa.");
  if (!cc || (!cc.activa && actual?.cuentaContableId !== cc.id)) throw new MovimientoError("La cuenta contable elegida no está activa.");
}

/**
 * Convierte el input en los campos a guardar, limpiando lo que no aplica al
 * tipo/medio. `existente` define qué campos "originales" se pueden tocar:
 * mientras el movimiento no fue aprobado, el detalle y la fecha de pago
 * originales se corrigen junto con los actuales; una vez aprobado, quedan fijos.
 */
function camposDesdeInput(input: MovimientoInput, existente?: Movimiento) {
  const esCheque = input.medioPago === "CHEQUE";
  const conComprobante = !MEDIOS_SIN_COMPROBANTE.includes(input.medioPago);
  const fijarOriginales = !existente || existente.estadoControl !== "APROBADO";

  const fechaPagoEfectiva = esCheque ? (fijarOriginales ? input.fechaPago : input.fechaPagoEfectiva ?? input.fechaPago) ?? null : null;
  const fechaPagoOriginal = esCheque
    ? fijarOriginales
      ? input.fechaPago ?? null
      : existente!.fechaPagoOriginal ?? fechaPagoEfectiva // si recién pasa a cheque, la original es la primera que se carga
    : null;

  return {
    tipo: input.tipo,
    cuentaMonedaId: input.cuentaMonedaId!,
    cuentaContableId: input.cuentaContableId!,
    fecha: input.fecha,
    importe: input.importe,
    detalle: input.detalle,
    detalleOriginal: fijarOriginales ? input.detalle : existente!.detalleOriginal,
    medioPago: input.medioPago,
    chequeTipo: esCheque ? input.chequeTipo ?? null : null,
    numeroCheque: esCheque ? input.numeroCheque : null,
    fechaPagoOriginal,
    fechaPagoEfectiva,
    // Si sigue siendo cheque conserva su estado; si recién pasa a cheque, entra en cartera.
    chequeEstado: esCheque ? (existente?.chequeEstado ?? "PENDIENTE") : null,
    codigoCliente: conComprobante && input.tipo === "INGRESO" ? input.codigoCliente : null,
    numeroRecibo: conComprobante && input.tipo === "INGRESO" ? input.numeroRecibo : null,
    numeroOrdenPago: conComprobante && input.tipo === "EGRESO" ? input.numeroOrdenPago : null,
    observaciones: input.observaciones,
  };
}

export async function crearMovimiento(user: SessionUser, input: MovimientoInput) {
  await validarReferencias(user, input);
  return db.$transaction((tx) => insertarMovimiento(tx, user, input));
}

/**
 * Inserta un movimiento ya validado (referencias incluidas) dentro de una
 * transacción existente. Lo usan el alta normal y el pago de cuotas.
 */
export async function insertarMovimiento(tx: Prisma.TransactionClient, user: SessionUser, input: MovimientoInput, comentario?: string) {
  const datos = camposDesdeInput(input);
  const mov = await tx.movimiento.create({ data: { ...datos, creadoPorId: user.id } });
  await tx.movimientoHistorial.create({ data: { movimientoId: mov.id, usuarioId: user.id, accion: "CREACION", comentario } });
  await audit(
    { usuarioId: user.id, accion: "movimiento.crear", entidad: "movimiento", entidadId: mov.id, detalle: JSON.parse(JSON.stringify(datos)) },
    tx,
  );
  return mov;
}

export { validarReferencias };

export async function editarMovimiento(user: SessionUser, id: number, input: MovimientoInput) {
  const antes = await movimientoConAcceso(user, id);
  await validarReferencias(user, input, antes);
  const datos = camposDesdeInput(input, antes);
  const cambios = diff(antes, datos);
  if (Object.keys(cambios).length === 0) return { cambios };

  await db.$transaction(async (tx) => {
    await tx.movimiento.update({ where: { id }, data: datos });
    await tx.movimientoHistorial.create({ data: { movimientoId: id, usuarioId: user.id, accion: "EDICION", cambios } });
    await audit({ usuarioId: user.id, accion: "movimiento.editar", entidad: "movimiento", entidadId: id, detalle: cambios }, tx);
  });
  return { cambios };
}

/** Aprueba movimientos pendientes. Devuelve cuántos se aprobaron y por qué se omitieron otros. */
export async function aprobarMovimientos(user: SessionUser, ids: number[]) {
  const acceso = await whereAcceso(user);
  const movs = await db.movimiento.findMany({ where: { id: { in: ids }, ...acceso } });
  const omitidos: string[] = [];
  let aprobados = 0;

  for (const m of movs) {
    if (m.estadoControl !== "PENDIENTE") {
      omitidos.push(`#${m.id} ya no está pendiente`);
      continue;
    }
    await db.$transaction(async (tx) => {
      // updateMany con condición de estado: evita aprobar dos veces en paralelo.
      const r = await tx.movimiento.updateMany({
        where: { id: m.id, estadoControl: "PENDIENTE" },
        data: { estadoControl: "APROBADO", controladoPorId: user.id, controladoEn: new Date(), motivoRechazo: null },
      });
      if (r.count === 0) return;
      aprobados++;
      await tx.movimientoHistorial.create({ data: { movimientoId: m.id, usuarioId: user.id, accion: "APROBACION" } });
      await audit({ usuarioId: user.id, accion: "movimiento.aprobar", entidad: "movimiento", entidadId: m.id }, tx);
    });
  }
  if (movs.length < ids.length) omitidos.push(`${ids.length - movs.length} sin acceso o inexistente(s)`);
  return { aprobados, omitidos };
}

export async function rechazarMovimiento(user: SessionUser, id: number, motivo: string) {
  const m = await movimientoConAcceso(user, id);
  if (m.estadoControl !== "PENDIENTE") throw new MovimientoError("El movimiento ya no está pendiente.");

  await db.$transaction(async (tx) => {
    await tx.movimiento.update({
      where: { id },
      data: { estadoControl: "RECHAZADO", motivoRechazo: motivo, controladoPorId: user.id, controladoEn: new Date() },
    });
    await tx.movimientoHistorial.create({ data: { movimientoId: id, usuarioId: user.id, accion: "RECHAZO", comentario: motivo } });
    await audit({ usuarioId: user.id, accion: "movimiento.rechazar", entidad: "movimiento", entidadId: id, detalle: { motivo } }, tx);
  });
  return m;
}

/** Vuelve a mandar a control un movimiento rechazado (después de corregirlo). */
export async function reenviarMovimiento(user: SessionUser, id: number) {
  const m = await movimientoConAcceso(user, id);
  if (m.estadoControl !== "RECHAZADO") throw new MovimientoError("Solo se pueden reenviar movimientos rechazados.");
  await db.$transaction(async (tx) => {
    await tx.movimiento.update({
      where: { id },
      data: { estadoControl: "PENDIENTE", controladoPorId: null, controladoEn: null },
    });
    await tx.movimientoHistorial.create({
      data: { movimientoId: id, usuarioId: user.id, accion: "REENVIO", comentario: `Motivo del rechazo anterior: ${m.motivoRechazo}` },
    });
    await audit({ usuarioId: user.id, accion: "movimiento.reenviar", entidad: "movimiento", entidadId: id }, tx);
  });
}
