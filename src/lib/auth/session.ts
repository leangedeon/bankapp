import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { Rol } from "@/generated/prisma/client";

export const SESSION_COOKIE = "tes_session";
const SESSION_HOURS = 12;
const RENEW_BELOW_HOURS = 6;

export type SessionUser = {
  id: number;
  email: string;
  nombre: string;
  rol: Rol;
  veTablero: boolean;
};

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function secureCookies() {
  return (process.env.APP_URL ?? "").startsWith("https://");
}

export async function createSession(usuarioId: number, meta: { ip?: string; userAgent?: string }) {
  const token = randomBytes(32).toString("base64url");
  const expiraEn = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.sesion.create({
    data: { id: hashToken(token), usuarioId, expiraEn, ip: meta.ip, userAgent: meta.userAgent?.slice(0, 300) },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    // Sin `expires`: cookie de sesión del navegador (se borra al cerrarlo).
    // La validez real la define `sesiones.expira_en`.
  });
}

/** Usuario de la sesión actual (o null). Se resuelve una vez por request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const sesion = await db.sesion.findUnique({
    where: { id: hashToken(token) },
    include: {
      usuario: { select: { id: true, email: true, nombre: true, rol: true, veTablero: true, activo: true } },
    },
  });
  if (!sesion || sesion.expiraEn < new Date() || !sesion.usuario.activo) return null;

  // Renovación deslizante: 12 h desde la última actividad.
  if (sesion.expiraEn.getTime() - Date.now() < RENEW_BELOW_HOURS * 3600_000) {
    await db.sesion.update({
      where: { id: sesion.id },
      data: { expiraEn: new Date(Date.now() + SESSION_HOURS * 3600_000) },
    });
  }

  const { id, email, nombre, rol, veTablero } = sesion.usuario;
  return { id, email, nombre, rol, veTablero };
});

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.sesion.deleteMany({ where: { id: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}
