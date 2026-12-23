"use server";

import { revalidatePath } from "next/cache";
import { requirePermiso } from "@/lib/auth/guards";
import { formToObject, zodErrors, type FormState } from "@/lib/forms";
import { MovimientoError } from "@/lib/movimientos/service";
import { agregarNota, cambiarCierreSeguimiento, guardarSeguimiento, seguimientoSchema } from "@/lib/seguimiento";
import { idParam, texto } from "@/lib/zod-helpers";

async function ejecutar(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    const r = await fn();
    revalidatePath("/seguimiento-rechazados", "layout");
    return r;
  } catch (e) {
    if (e instanceof MovimientoError) return { error: e.message };
    throw e;
  }
}

export async function guardar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const parsed = seguimientoSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  return ejecutar(async () => {
    const n = await guardarSeguimiento(user, id, parsed.data);
    return { ok: true, message: n ? "Seguimiento guardado." : "No había cambios para guardar." };
  });
}

export async function cerrar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const cerrado = fd.get("op") === "cerrar";
  return ejecutar(async () => {
    await cambiarCierreSeguimiento(user, id, cerrado);
    return { ok: true, message: cerrado ? "Seguimiento cerrado." : "Seguimiento reabierto." };
  });
}

export async function anotar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const nota = texto("Escribí la nota", 2000).safeParse(String(fd.get("nota") ?? ""));
  if (!nota.success) return { error: nota.error.issues[0].message, fieldErrors: { nota: [nota.error.issues[0].message] } };
  return ejecutar(async () => {
    await agregarNota(user, id, nota.data);
    return { ok: true, message: "Nota agregada." };
  });
}
