import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";
import { MovimientoError, movimientoConAcceso, whereAcceso } from "@/lib/movimientos/service";
import { fecha, textoOpcional } from "@/lib/zod-helpers";
import type { Movimiento } from "@/generated/prisma/client";

/*
 * Seguimiento de Cheques Rechazados: lo que se gestiona después de que el banco
 * rechaza un cheque (nota de débito, pago al proveedor, cobro, devolución).
 * No toca el movimiento ni los saldos.
 */

const fechaOpcional = z
  .string()
  .optional()
  .transform((v) => v || null)
  .pipe(fecha.nullable());

export const seguimientoSchema = z.object({
  entregadoA: textoOpcional(200),
  fechaEntrega: fechaOpcional,
  notaDebitoNumero: textoOpcional(30),
  notaDebitoFecha: fechaOpcional,
  fechaPagoProveedor: fechaOpcional,
  numeroOrdenPago: textoOpcional(30),
  fechaCobro: fechaOpcional,
  fechaDevolucion: fechaOpcional,
});

/** Los seis datos del seguimiento, en el orden en que suelen ocurrir. */
export const DATOS_SEGUIMIENTO = [
  ["notaDebitoNumero", "N° de nota de débito interna"],
  ["notaDebitoFecha", "Fecha de nota de débito interna"],
  ["fechaPagoProveedor", "Fecha de pago al proveedor"],
  ["numeroOrdenPago", "N° de orden de pago"],
  ["fechaCobro", "Fecha de cobro"],
  ["fechaDevolucion", "Fecha de devolución física / endoso"],
] as const;

async function rechazadoConAcceso(user: SessionUser, id: number) {
  const m = await movimientoConAcceso(user, id);
  if (m.medioPago !== "CHEQUE" || m.chequeEstado !== "RECHAZADO") throw new MovimientoError("El cheque ya no está rechazado.");
  return m;
}

export async function guardarSeguimiento(user: SessionUser, id: number, datos: z.infer<typeof seguimientoSchema>) {
  await rechazadoConAcceso(user, id);
  return db.$transaction(async (tx) => {
    const antes = await tx.chequeSeguimiento.upsert({ where: { movimientoId: id }, create: { movimientoId: id }, update: {} });
    if (antes.cerrado) throw new MovimientoError("El seguimiento está cerrado: reabrilo para modificarlo.");
    const cambios = diff(antes, datos);
    if (!Object.keys(cambios).length) return 0;
    await tx.chequeSeguimiento.update({ where: { movimientoId: id }, data: datos });
    await audit({ usuarioId: user.id, accion: "seguimiento.editar", entidad: "cheque_rechazado", entidadId: id, detalle: cambios }, tx);
    return Object.keys(cambios).length;
  });
}

export async function cambiarCierreSeguimiento(user: SessionUser, id: number, cerrado: boolean) {
  await rechazadoConAcceso(user, id);
  const datos = { cerrado, cerradoPorId: cerrado ? user.id : null, cerradoEn: cerrado ? new Date() : null };
  await db.$transaction(async (tx) => {
    await tx.chequeSeguimiento.upsert({ where: { movimientoId: id }, create: { movimientoId: id, ...datos }, update: datos });
    await audit({ usuarioId: user.id, accion: cerrado ? "seguimiento.cerrar" : "seguimiento.reabrir", entidad: "cheque_rechazado", entidadId: id }, tx);
  });
}

/** Las notas no se editan ni se borran: quedan con su autor y su fecha (también con el seguimiento cerrado). */
export async function agregarNota(user: SessionUser, id: number, texto: string) {
  await rechazadoConAcceso(user, id);
  await db.$transaction(async (tx) => {
    await tx.chequeNota.create({ data: { movimientoId: id, usuarioId: user.id, texto } });
    await audit({ usuarioId: user.id, accion: "seguimiento.nota", entidad: "cheque_rechazado", entidadId: id, detalle: { nota: texto } }, tx);
  });
}

/**
 * La otra punta del cheque en el maestro: si el rechazado es uno recibido, el
 * egreso con que se entregó (y al revés). Se reconoce por el mismo número de
 * cheque y el mismo importe, en sentido contrario.
 */
export async function contraparteDe(user: SessionUser, m: Pick<Movimiento, "id" | "tipo" | "numeroCheque" | "importe">) {
  if (!m.numeroCheque) return [];
  return db.movimiento.findMany({
    where: {
      ...(await whereAcceso(user)),
      medioPago: "CHEQUE",
      numeroCheque: m.numeroCheque,
      importe: m.importe,
      tipo: m.tipo === "INGRESO" ? "EGRESO" : "INGRESO",
      estadoControl: { not: "RECHAZADO" },
      id: { not: m.id },
    },
    include: { cliente: { select: { nombre: true } }, cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: { select: { nombre: true } } } } } } },
    orderBy: { fecha: "asc" },
  });
}
