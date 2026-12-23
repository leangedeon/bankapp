"use server";

import { requirePermiso } from "@/lib/auth/guards";
import { obtenerOCrearCliente } from "@/lib/clientes";
import { claveCliente } from "@/lib/clientes-clave";
import { texto } from "@/lib/zod-helpers";

/** Crea un cliente desde el campo de búsqueda (si ya existe con otro formato, devuelve el existente). */
export async function crearCliente(nombre: string): Promise<{ cliente?: { id: number; nombre: string }; error?: string }> {
  const user = await requirePermiso("movimientos.gestionar");
  const r = texto("Ingresá el nombre del cliente", 150).safeParse(nombre);
  if (!r.success) return { error: r.error.issues[0].message };
  if (!claveCliente(r.data)) return { error: "El nombre tiene que tener letras o números." };
  return { cliente: (await obtenerOCrearCliente(user, r.data)).cliente };
}
