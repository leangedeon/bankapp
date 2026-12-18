"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/guards";
import { hashPassword, passwordSchema, verifyPassword } from "@/lib/auth/password";
import { hashToken, SESSION_COOKIE } from "@/lib/auth/session";
import { zodErrors, type FormState } from "@/lib/forms";

const schema = z
  .object({ actual: z.string().min(1, "Ingresá tu contraseña actual"), password: passwordSchema, confirmacion: z.string() })
  .refine((d) => d.password === d.confirmacion, { path: ["confirmacion"], message: "Las contraseñas no coinciden" });

export async function cambiarPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = schema.safeParse({ actual: fd.get("actual"), password: fd.get("password"), confirmacion: fd.get("confirmacion") });
  if (!parsed.success) return zodErrors(parsed.error);

  const u = await db.usuario.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(parsed.data.actual, u.passwordHash))) {
    return { fieldErrors: { actual: ["La contraseña actual no es correcta"] } };
  }

  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const passwordHash = await hashPassword(parsed.data.password);
  await db.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id: user.id }, data: { passwordHash } });
    // Cierra las demás sesiones abiertas, mantiene la actual.
    await tx.sesion.deleteMany({ where: { usuarioId: user.id, id: { not: hashToken(token) } } });
    await audit({ usuarioId: user.id, accion: "password.cambiada" }, tx);
  });
  return { ok: true, message: "Contraseña actualizada. Se cerraron tus otras sesiones." };
}
