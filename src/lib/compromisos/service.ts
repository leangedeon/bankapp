import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import { cuentasMonedaPermitidas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";
import { movimientoSchema } from "@/lib/movimientos/schema";
import { insertarMovimiento, MovimientoError, validarReferencias } from "@/lib/movimientos/service";
import { fecha, importe, texto, textoOpcional } from "@/lib/zod-helpers";
import type { Prisma } from "@/generated/prisma/client";
import { fechasMensuales, MEDIOS_CUOTA } from "./calendario";

export class CompromisoError extends Error {}

const importePositivo = importe.refine((v) => Number(v) > 0, "Debe ser mayor a cero");

export const compromisoSchema = z.object({
  tipo: z.enum(["PRESTAMO", "LEASING", "OTRO"], { error: "Elegí el tipo" }),
  descripcion: texto("Ingresá una descripción", 200),
  tipoMovimiento: z.enum(["INGRESO", "EGRESO"]),
  cuentaMonedaId: z.coerce.number().int().positive("Elegí la cuenta"),
  cuentaContableId: z.coerce.number().int().positive("Elegí la cuenta contable"),
  medioPago: z.enum(MEDIOS_CUOTA, { error: "Elegí el medio de pago" }),
  cantidadCuotas: z.coerce.number().int("Número entero").min(1, "Mínimo 1").max(600, "Máximo 600"),
  importeCuota: importePositivo,
  fechaPrimera: fecha,
  observaciones: textoOpcional(2000),
});
export type CompromisoInput = z.infer<typeof compromisoSchema>;

export const datosBasicosSchema = compromisoSchema.pick({ descripcion: true, cuentaContableId: true, medioPago: true, observaciones: true });

/** Filtro de acceso por cuenta. */
export async function whereCompromisoAcceso(user: SessionUser): Promise<Prisma.CompromisoWhereInput> {
  const permitidas = await cuentasMonedaPermitidas(user);
  return permitidas ? { cuentaMonedaId: { in: permitidas } } : {};
}

async function compromisoConAcceso(user: SessionUser, id: number) {
  const c = await db.compromiso.findFirst({ where: { id, ...(await whereCompromisoAcceso(user)) } });
  if (!c) throw new CompromisoError("Compromiso inexistente o sin acceso.");
  return c;
}

async function cuotaConAcceso(user: SessionUser, id: number) {
  const cuota = await db.cuota.findUnique({ where: { id }, include: { compromiso: true, movimiento: true } });
  if (!cuota) throw new CompromisoError("Cuota inexistente.");
  await compromisoConAcceso(user, cuota.compromisoId);
  return cuota;
}

/** Pasa a FINALIZADO si no quedan cuotas proyectadas; vuelve a ACTIVO si las hay. */
async function sincronizarEstado(tx: Prisma.TransactionClient, compromisoId: number) {
  const c = await tx.compromiso.findUniqueOrThrow({ where: { id: compromisoId } });
  if (c.estado === "CANCELADO") return;
  const pendientes = await tx.cuota.count({ where: { compromisoId, estado: "PROYECTADA" } });
  const estado = pendientes === 0 ? "FINALIZADO" : "ACTIVO";
  if (estado !== c.estado) await tx.compromiso.update({ where: { id: compromisoId }, data: { estado } });
}

export async function crearCompromiso(user: SessionUser, input: CompromisoInput) {
  const permitidas = await cuentasMonedaPermitidas(user);
  if (permitidas && !permitidas.includes(input.cuentaMonedaId)) throw new CompromisoError("No tenés acceso a la cuenta elegida.");
  const [cm, cc] = await Promise.all([
    db.cuentaMoneda.findUnique({ where: { id: input.cuentaMonedaId } }),
    db.cuentaContable.findUnique({ where: { id: input.cuentaContableId } }),
  ]);
  if (!cm?.activa) throw new CompromisoError("La cuenta elegida no está activa.");
  if (!cc?.activa) throw new CompromisoError("La cuenta contable elegida no está activa.");

  const { importeCuota, fechaPrimera, ...datos } = input;
  const fechas = fechasMensuales(fechaPrimera.toISOString().slice(0, 10), input.cantidadCuotas);

  return db.$transaction(async (tx) => {
    const c = await tx.compromiso.create({
      data: {
        ...datos,
        creadoPorId: user.id,
        cuotas: {
          create: fechas.map((f, i) => {
            const d = new Date(`${f}T00:00:00Z`);
            return { numero: i + 1, fechaOriginal: d, fecha: d, importeOriginal: importeCuota, importe: importeCuota };
          }),
        },
      },
    });
    await audit(
      {
        usuarioId: user.id,
        accion: "compromiso.crear",
        entidad: "compromiso",
        entidadId: c.id,
        detalle: { ...JSON.parse(JSON.stringify(datos)), importeCuota, fechaPrimera: fechas[0] },
      },
      tx,
    );
    return c;
  });
}

export async function editarDatosBasicos(user: SessionUser, id: number, input: z.infer<typeof datosBasicosSchema>) {
  const antes = await compromisoConAcceso(user, id);
  if (input.cuentaContableId !== antes.cuentaContableId) {
    const cc = await db.cuentaContable.findUnique({ where: { id: input.cuentaContableId } });
    if (!cc?.activa) throw new CompromisoError("La cuenta contable elegida no está activa.");
  }
  const cambios = diff(antes, input);
  if (!Object.keys(cambios).length) return 0;
  await db.$transaction(async (tx) => {
    await tx.compromiso.update({ where: { id }, data: input });
    await audit({ usuarioId: user.id, accion: "compromiso.editar", entidad: "compromiso", entidadId: id, detalle: cambios }, tx);
  });
  return Object.keys(cambios).length;
}

/** Ajusta fecha e importe de una cuota proyectada (p.ej. para coincidir con el extracto). */
export async function editarCuota(user: SessionUser, cuotaId: number, nueva: { fecha: Date; importe: string }) {
  const cuota = await cuotaConAcceso(user, cuotaId);
  if (cuota.estado !== "PROYECTADA") throw new CompromisoError("Solo se editan cuotas proyectadas.");
  const cambios = diff(cuota, nueva);
  if (!Object.keys(cambios).length) return;
  await db.$transaction(async (tx) => {
    await tx.cuota.update({ where: { id: cuotaId }, data: nueva });
    await audit(
      { usuarioId: user.id, accion: "cuota.editar", entidad: "compromiso", entidadId: cuota.compromisoId, detalle: { cuota: cuota.numero, ...cambios } },
      tx,
    );
  });
}

/** Cambia el importe de todas las cuotas proyectadas desde la cuota N. */
export async function actualizarImporteDesde(user: SessionUser, compromisoId: number, desde: number, importeNuevo: string) {
  await compromisoConAcceso(user, compromisoId);
  return db.$transaction(async (tx) => {
    const r = await tx.cuota.updateMany({
      where: { compromisoId, estado: "PROYECTADA", numero: { gte: desde } },
      data: { importe: importeNuevo },
    });
    await audit(
      { usuarioId: user.id, accion: "cuota.actualizar_importe", entidad: "compromiso", entidadId: compromisoId, detalle: { desde, importe: importeNuevo, cuotas: r.count } },
      tx,
    );
    return r.count;
  });
}

/**
 * Registra el pago de una cuota: crea un movimiento real (queda pendiente de
 * control) y lo vincula a la cuota, todo en una transacción.
 */
export async function pagarCuota(
  user: SessionUser,
  cuotaId: number,
  pago: { fecha: Date; importe: string; codigoCliente?: string; numeroRecibo?: string; numeroOrdenPago?: string },
  /** Algo más que debe pasar en la misma transacción (p.ej. conciliar con la línea del extracto). */
  despues?: (tx: Prisma.TransactionClient, movimientoId: number) => Promise<void>,
) {
  const cuota = await cuotaConAcceso(user, cuotaId);
  if (cuota.estado !== "PROYECTADA") throw new CompromisoError("La cuota no está pendiente de pago.");
  const c = cuota.compromiso;

  const parsed = movimientoSchema.safeParse({
    tipo: c.tipoMovimiento,
    cuentaMonedaId: c.cuentaMonedaId,
    cuentaContableId: c.cuentaContableId,
    fecha: pago.fecha.toISOString().slice(0, 10),
    importe: pago.importe,
    detalle: `${c.descripcion} — cuota ${cuota.numero}/${c.cantidadCuotas}`,
    medioPago: c.medioPago,
    codigoCliente: pago.codigoCliente,
    numeroRecibo: pago.numeroRecibo,
    numeroOrdenPago: pago.numeroOrdenPago,
  });
  if (!parsed.success) throw new CompromisoError(parsed.error.issues[0].message);
  try {
    await validarReferencias(user, parsed.data, c);
  } catch (e) {
    if (e instanceof MovimientoError) throw new CompromisoError(e.message);
    throw e;
  }

  return db.$transaction(async (tx) => {
    const mov = await insertarMovimiento(tx, user, parsed.data, `Pago de la cuota ${cuota.numero} de "${c.descripcion}"`);
    // Condición de estado: evita pagar dos veces la misma cuota en paralelo.
    // La cuota toma la fecha e importe reales del pago (los originales se conservan).
    const r = await tx.cuota.updateMany({
      where: { id: cuotaId, estado: "PROYECTADA" },
      data: { estado: "PAGADA", movimientoId: mov.id, fecha: pago.fecha, importe: pago.importe },
    });
    if (r.count === 0) throw new CompromisoError("La cuota ya fue pagada.");
    await audit(
      { usuarioId: user.id, accion: "cuota.pagar", entidad: "compromiso", entidadId: c.id, detalle: { cuota: cuota.numero, movimientoId: mov.id, importe: pago.importe } },
      tx,
    );
    await sincronizarEstado(tx, c.id);
    if (despues) await despues(tx, mov.id);
    return mov;
  });
}

/*
 * Cuotas y extractos.
 *
 * Cuando el débito de una cuota aparece en el extracto, la línea se puede
 * resolver como "es la cuota N de tal compromiso": se paga la cuota con la
 * fecha e importe del banco y su movimiento queda conciliado con la línea.
 * Si el movimiento ya existe (p.ej. creado desde el extracto), se vincula a la
 * cuota sin crear otro. En los dos casos la cuota deja de proyectarse.
 */

const DIA = 86_400_000;
export const VENTANA_CUOTA_DIAS = 15;
const TOLERANCIA_IMPORTE = 0.2; // cuotas de importe variable (intereses, índices)

/** Cuotas proyectadas de compromisos vigentes de una cuenta, en un rango de fechas (para sugerir). */
export async function cuotasProyectadasDeCuenta(user: SessionUser, cuentaMonedaId: number, desde: Date, hasta: Date) {
  return db.cuota.findMany({
    where: {
      estado: "PROYECTADA",
      fecha: { gte: new Date(desde.getTime() - VENTANA_CUOTA_DIAS * DIA), lte: new Date(hasta.getTime() + VENTANA_CUOTA_DIAS * DIA) },
      compromiso: { ...(await whereCompromisoAcceso(user)), cuentaMonedaId, estado: { not: "CANCELADO" } },
    },
    include: { compromiso: { select: { id: true, descripcion: true, cantidadCuotas: true, tipoMovimiento: true, medioPago: true } } },
    orderBy: { fecha: "asc" },
  });
}
export type CuotaProyectada = Awaited<ReturnType<typeof cuotasProyectadasDeCuenta>>[number];

/**
 * Cuotas que pueden corresponder a un débito/crédito del banco: mismo sentido,
 * fecha a ±15 días e importe igual o parecido (±20%). Primero las de importe
 * exacto, después por cercanía de fecha. Máximo 3.
 */
export function cuotasParaLinea(linea: { fecha: Date; importe: Prisma.Decimal }, pool: CuotaProyectada[]) {
  const tipo = linea.importe.isNegative() ? "EGRESO" : "INGRESO";
  const abs = Number(linea.importe.abs());
  return pool
    .filter(
      (q) =>
        q.compromiso.tipoMovimiento === tipo &&
        Math.abs(q.fecha.getTime() - linea.fecha.getTime()) <= VENTANA_CUOTA_DIAS * DIA &&
        Math.abs(Number(q.importe) - abs) <= abs * TOLERANCIA_IMPORTE,
    )
    .map((q) => ({ q, exacto: Number(q.importe) === abs, distancia: Math.abs(q.fecha.getTime() - linea.fecha.getTime()) }))
    .sort((a, b) => Number(b.exacto) - Number(a.exacto) || a.distancia - b.distancia)
    .slice(0, 3);
}

/** Vincula una cuota proyectada a un movimiento ya existente: la cuota queda pagada con sus datos reales. */
export async function vincularCuota(user: SessionUser, cuotaId: number, movimientoId: number) {
  const cuota = await cuotaConAcceso(user, cuotaId);
  if (cuota.estado !== "PROYECTADA") throw new CompromisoError("La cuota no está pendiente de pago.");
  const c = cuota.compromiso;
  const m = await db.movimiento.findFirst({ where: { id: movimientoId, cuentaMonedaId: c.cuentaMonedaId }, include: { cuota: true } });
  if (!m) throw new CompromisoError("El movimiento no es de la cuenta del compromiso.");
  if (m.cuota) throw new CompromisoError(`El movimiento #${m.id} ya es el pago de otra cuota.`);
  if (m.tipo !== c.tipoMovimiento) throw new CompromisoError(m.tipo === "INGRESO" ? "El movimiento es un ingreso y la cuota, un egreso." : "El movimiento es un egreso y la cuota, un ingreso.");
  if (m.estadoControl === "RECHAZADO") throw new CompromisoError("El movimiento está rechazado.");
  const fecha = m.medioPago === "CHEQUE" ? (m.fechaPagoEfectiva ?? m.fecha) : m.fecha;

  await db.$transaction(async (tx) => {
    const r = await tx.cuota.updateMany({
      where: { id: cuotaId, estado: "PROYECTADA" },
      data: { estado: "PAGADA", movimientoId: m.id, fecha, importe: m.importe },
    });
    if (r.count === 0) throw new CompromisoError("La cuota ya fue pagada.");
    await audit(
      { usuarioId: user.id, accion: "cuota.vincular", entidad: "compromiso", entidadId: c.id, detalle: {
          cuota: cuota.numero,
          movimientoId: m.id,
          importe: m.importe.toFixed(2),
          // Para desvincular: la cuota vuelve a su fecha e importe proyectados.
          antes: { fecha: cuota.fecha.toISOString().slice(0, 10), importe: cuota.importe.toFixed(2) },
        } },
      tx,
    );
    await sincronizarEstado(tx, c.id);
  });
  return { cuota: cuota.numero, de: c.cantidadCuotas, descripcion: c.descripcion };
}

/**
 * Deshace un vínculo hecho con vincularCuota: la cuota vuelve a proyectarse y
 * el movimiento queda como estaba. Si el movimiento se creó al pagar la cuota,
 * no corresponde (se revierte rechazando el pago).
 */
export async function desvincularCuota(user: SessionUser, cuotaId: number) {
  const cuota = await cuotaConAcceso(user, cuotaId);
  if (cuota.estado !== "PAGADA" || !cuota.movimientoId) throw new CompromisoError("La cuota no está pagada.");
  const vinculo = await db.auditLog.findFirst({
    orderBy: { id: "desc" },
    where: { accion: "cuota.vincular", entidad: "compromiso", entidadId: String(cuota.compromisoId), detalle: { path: ["movimientoId"], equals: cuota.movimientoId } },
  });
  if (!vinculo) {
    throw new CompromisoError("El movimiento se creó al pagar la cuota: para deshacerlo, rechazalo en control y revertí el pago desde el préstamo.");
  }
  await db.$transaction(async (tx) => {
    const antes = (vinculo.detalle as { antes?: { fecha?: string; importe?: string } } | null)?.antes;
    await tx.cuota.update({
      where: { id: cuotaId },
      data: {
        estado: "PROYECTADA",
        movimientoId: null,
        ...(antes?.fecha && antes.importe ? { fecha: new Date(`${antes.fecha}T00:00:00Z`), importe: antes.importe } : {}),
      },
    });
    await audit(
      { usuarioId: user.id, accion: "cuota.desvincular", entidad: "compromiso", entidadId: cuota.compromisoId, detalle: { cuota: cuota.numero, movimientoId: cuota.movimientoId } },
      tx,
    );
    await sincronizarEstado(tx, cuota.compromisoId);
  });
}

/** Si el movimiento de pago fue rechazado, la cuota vuelve a quedar proyectada. */
export async function revertirPago(user: SessionUser, cuotaId: number) {
  const cuota = await cuotaConAcceso(user, cuotaId);
  if (cuota.estado !== "PAGADA" || !cuota.movimiento) throw new CompromisoError("La cuota no está pagada.");
  if (cuota.movimiento.estadoControl !== "RECHAZADO") {
    throw new CompromisoError("Solo se revierte el pago si su movimiento fue rechazado.");
  }
  await db.$transaction(async (tx) => {
    await tx.cuota.update({ where: { id: cuotaId }, data: { estado: "PROYECTADA", movimientoId: null } });
    await audit(
      { usuarioId: user.id, accion: "cuota.revertir_pago", entidad: "compromiso", entidadId: cuota.compromisoId, detalle: { cuota: cuota.numero, movimientoId: cuota.movimientoId } },
      tx,
    );
    await sincronizarEstado(tx, cuota.compromisoId);
  });
}

/** Cancela el compromiso: las cuotas proyectadas se anulan (dejan de proyectarse). */
export async function cancelarCompromiso(user: SessionUser, id: number, motivo: string) {
  const c = await compromisoConAcceso(user, id);
  if (c.estado === "CANCELADO") throw new CompromisoError("El compromiso ya está cancelado.");
  return db.$transaction(async (tx) => {
    const r = await tx.cuota.updateMany({ where: { compromisoId: id, estado: "PROYECTADA" }, data: { estado: "ANULADA" } });
    await tx.compromiso.update({
      where: { id },
      data: { estado: "CANCELADO", observaciones: [c.observaciones, `Cancelado: ${motivo}`].filter(Boolean).join("\n") },
    });
    await audit({ usuarioId: user.id, accion: "compromiso.cancelar", entidad: "compromiso", entidadId: id, detalle: { motivo, cuotasAnuladas: r.count } }, tx);
    return r.count;
  });
}

/**
 * Cuotas que todavía impactarán en la cuenta hasta `hasta` (inclusive):
 * proyectadas, o pagadas cuyo movimiento fue rechazado. Base del saldo proyectado.
 */
export async function cuotasPorImpactar(user: SessionUser, hasta: Date, cuentaMonedaId?: number) {
  return db.cuota.findMany({
    where: {
      fecha: { lte: hasta },
      OR: [{ estado: "PROYECTADA" }, { estado: "PAGADA", movimiento: { estadoControl: "RECHAZADO" } }, { estado: "PAGADA", movimiento: { chequeEstado: "RECHAZADO" } }],
      compromiso: { ...(await whereCompromisoAcceso(user)), estado: { not: "CANCELADO" }, ...(cuentaMonedaId ? { cuentaMonedaId } : {}) },
    },
    include: { compromiso: { select: { descripcion: true, tipoMovimiento: true, cuentaMonedaId: true, cantidadCuotas: true } } },
    orderBy: { fecha: "asc" },
  });
}
