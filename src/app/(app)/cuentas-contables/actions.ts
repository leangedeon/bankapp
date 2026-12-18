"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, auditCambios, diff } from "@/lib/audit";
import { requirePermiso } from "@/lib/auth/guards";
import { zodErrors, type FormState } from "@/lib/forms";
import { esDuplicado } from "@/lib/prisma-errors";
import { checkbox, idParam, texto } from "@/lib/zod-helpers";

const schema = z.object({
  codigo: texto("Ingresá el código", 30).regex(/^[\w.\-]+$/, "Solo letras, números, punto o guion"),
  descripcion: texto("Ingresá la descripción", 200),
  activa: checkbox,
});

export async function guardarCuentaContable(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("cuentasContables.gestionar");
  const id = fd.get("id") ? idParam.parse(fd.get("id")) : null;
  const parsed = schema.safeParse({
    codigo: fd.get("codigo"),
    descripcion: fd.get("descripcion"),
    activa: id ? fd.get("activa") : "on",
  });
  if (!parsed.success) return zodErrors(parsed.error);

  try {
    await db.$transaction(async (tx) => {
      if (id) {
        const antes = await tx.cuentaContable.findUniqueOrThrow({ where: { id } });
        await tx.cuentaContable.update({ where: { id }, data: parsed.data });
        await auditCambios({ usuarioId: user.id, accion: "cuenta_contable.editar", entidad: "cuenta_contable", entidadId: id, detalle: diff(antes, parsed.data) }, tx);
      } else {
        const c = await tx.cuentaContable.create({ data: parsed.data });
        await audit({ usuarioId: user.id, accion: "cuenta_contable.crear", entidad: "cuenta_contable", entidadId: c.id, detalle: parsed.data }, tx);
      }
    });
  } catch (e) {
    if (esDuplicado(e)) return { fieldErrors: { codigo: ["Ya existe una cuenta contable con ese código"] }, error: "Código duplicado." };
    throw e;
  }

  revalidatePath("/cuentas-contables");
  return { ok: true, message: id ? "Cuenta contable actualizada." : `Cuenta ${parsed.data.codigo} creada.` };
}
