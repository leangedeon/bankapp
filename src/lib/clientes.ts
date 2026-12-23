import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";
import { claveCliente } from "@/lib/clientes-clave";
import { esDuplicado } from "@/lib/prisma-errors";

/** Todos los clientes, para el campo que busca o crea. */
export function opcionesClientes() {
  return db.cliente.findMany({ select: { id: true, nombre: true }, orderBy: { nombre: "asc" } });
}

/** Devuelve el cliente con ese nombre; si no existe, lo crea. Nunca duplica. */
export async function obtenerOCrearCliente(user: SessionUser, nombre: string) {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  const clave = claveCliente(limpio);
  const select = { id: true, nombre: true } as const;
  const existente = await db.cliente.findUnique({ where: { clave }, select });
  if (existente) return { cliente: existente, nuevo: false };
  try {
    const cliente = await db.$transaction(async (tx) => {
      const c = await tx.cliente.create({ data: { nombre: limpio, clave, creadoPorId: user.id }, select });
      await audit({ usuarioId: user.id, accion: "cliente.crear", entidad: "cliente", entidadId: c.id, detalle: { nombre: limpio } }, tx);
      return c;
    });
    return { cliente, nuevo: true };
  } catch (e) {
    // Dos personas lo crearon a la vez: vale el que quedó.
    if (esDuplicado(e)) return { cliente: await db.cliente.findUniqueOrThrow({ where: { clave }, select }), nuevo: false };
    throw e;
  }
}
