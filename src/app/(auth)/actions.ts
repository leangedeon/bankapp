"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, clientIp } from "@/lib/audit";
import { createSession, destroySession, getSessionUser, hashToken } from "@/lib/auth/session";
import { enviarLinkReset, hashPassword, passwordSchema, verifyPassword } from "@/lib/auth/password";
import { zodErrors, type FormState } from "@/lib/forms";

const MAX_INTENTOS = 5;
const VENTANA_MIN = 15;
// Hash real de una contraseña aleatoria: se compara cuando el email no existe
// para que el tiempo de respuesta no revele qué emails están registrados.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword(crypto.randomUUID()));

const loginSchema = z.object({
  email: z.email("Email inválido").transform((e) => e.toLowerCase()),
  password: z.string().min(1, "Ingresá la contraseña"),
});

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return zodErrors(parsed.error);
  const { email, password } = parsed.data;

  const fallidos = await db.auditLog.count({
    where: {
      accion: "login.fallido",
      fecha: { gte: new Date(Date.now() - VENTANA_MIN * 60_000) },
      detalle: { path: ["email"], equals: email },
    },
  });
  if (fallidos >= MAX_INTENTOS) {
    return { error: `Demasiados intentos fallidos. Esperá ${VENTANA_MIN} minutos o restablecé la contraseña.` };
  }

  const usuario = await db.usuario.findUnique({ where: { email } });
  const ok = await verifyPassword(password, usuario?.passwordHash ?? (await getDummyHash()));
  if (!usuario || !ok || !usuario.activo) {
    await audit({
      usuarioId: usuario?.id ?? null,
      accion: "login.fallido",
      detalle: { email, motivo: !usuario ? "email" : !ok ? "password" : "inactivo" },
    });
    return { error: "Email o contraseña incorrectos." };
  }

  const h = await headers();
  await createSession(usuario.id, { ip: await clientIp(), userAgent: h.get("user-agent") ?? undefined });
  await db.usuario.update({ where: { id: usuario.id }, data: { ultimoAcceso: new Date() } });
  await audit({ usuarioId: usuario.id, accion: "login" });

  redirect("/");
}

export async function logout() {
  const user = await getSessionUser();
  if (user) await audit({ usuarioId: user.id, accion: "logout" });
  await destroySession();
  redirect("/login");
}

export async function solicitarReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.email("Email inválido").safeParse(String(fd.get("email") ?? "").toLowerCase());
  if (!parsed.success) return { fieldErrors: { email: ["Email inválido"] } };

  const usuario = await db.usuario.findUnique({ where: { email: parsed.data } });
  if (usuario?.activo) {
    const recientes = await db.passwordResetToken.count({
      where: { usuarioId: usuario.id, creadoEn: { gte: new Date(Date.now() - 15 * 60_000) } },
    });
    if (recientes < 3) {
      await enviarLinkReset(usuario);
      await audit({ usuarioId: usuario.id, accion: "password.reset_solicitado" });
    }
  }
  // Siempre la misma respuesta, exista o no el email.
  return { ok: true, message: "Si el email está registrado, te enviamos un link para restablecer la contraseña." };
}

const resetSchema = z
  .object({ token: z.string().min(20), password: passwordSchema, confirmacion: z.string() })
  .refine((d) => d.password === d.confirmacion, { path: ["confirmacion"], message: "Las contraseñas no coinciden" });

export async function restablecer(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({
    token: fd.get("token"),
    password: fd.get("password"),
    confirmacion: fd.get("confirmacion"),
  });
  if (!parsed.success) return zodErrors(parsed.error);

  const registro = await db.passwordResetToken.findUnique({ where: { id: hashToken(parsed.data.token) } });
  if (!registro || registro.usadoEn || registro.expiraEn < new Date()) {
    return { error: "El link es inválido o venció. Pedí uno nuevo." };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await db.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id: registro.usuarioId }, data: { passwordHash } });
    await tx.passwordResetToken.update({ where: { id: registro.id }, data: { usadoEn: new Date() } });
    // Invalida otros links pendientes y cierra todas las sesiones abiertas.
    await tx.passwordResetToken.deleteMany({ where: { usuarioId: registro.usuarioId, usadoEn: null } });
    await tx.sesion.deleteMany({ where: { usuarioId: registro.usuarioId } });
    await audit({ usuarioId: registro.usuarioId, accion: "password.restablecida" }, tx);
  });

  redirect("/login?restablecida=1");
}
