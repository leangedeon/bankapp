import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { appUrl, plantilla, sendMail } from "@/lib/mail";
import { hashToken } from "./session";
import { APP_NOMBRE } from "@/lib/marca";

const ROUNDS = 12;
const RESET_MINUTES = 60;

export const passwordSchema = z
  .string()
  .min(10, "La contraseña debe tener al menos 10 caracteres")
  .max(200, "La contraseña es demasiado larga");

export const hashPassword = (plain: string) => bcrypt.hash(plain, ROUNDS);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

/** Crea un token de un solo uso y envía el link de restablecimiento. */
export async function enviarLinkReset(usuario: { id: number; email: string; nombre: string }) {
  const token = randomBytes(32).toString("base64url");
  await db.passwordResetToken.create({
    data: {
      id: hashToken(token),
      usuarioId: usuario.id,
      expiraEn: new Date(Date.now() + RESET_MINUTES * 60_000),
    },
  });
  const link = appUrl(`/restablecer?token=${token}`);
  return sendMail({
    to: usuario.email,
    subject: `Restablecer contraseña — ${APP_NOMBRE}`,
    ...plantilla({
      saludo: `Hola ${usuario.nombre},`,
      parrafos: [`Recibimos un pedido para restablecer tu contraseña. El link es válido por ${RESET_MINUTES} minutos.`],
      boton: { texto: "Definir nueva contraseña", url: link },
      nota: "Si no lo pediste, ignorá este mensaje: tu contraseña no cambia.",
    }),
  });
}
