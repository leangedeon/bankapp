import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { APP_NOMBRE } from "@/lib/marca";

/**
 * Cuenta y servidor con los que el sistema envía los emails. Se cargan en la
 * pantalla Configuración y se guardan en la tabla `configuracion`.
 *
 * La clave va cifrada (AES-256-GCM) porque esa tabla entra en los backups. La
 * llave se deriva de la contraseña de la base, que está en el .env y no en los
 * backups: si esa contraseña cambia, hay que volver a cargar la clave.
 */
const CLAVE = "mail.gmail";

/** Valores por defecto: los de Gmail. */
export const SERVIDOR_DEFECTO = "smtp.gmail.com";
export const PUERTO_DEFECTO = 465;

/** `remitente` es solo el nombre: al enviar se junta con la cuenta ("BankApp <cuenta@gmail.com>"). */
export type CredencialesMail = { cuenta: string; clave: string; servidor: string; puerto: number; remitente: string };
type Guardado = Pick<CredencialesMail, "cuenta" | "clave"> & Partial<CredencialesMail>;

let llave: { origen: string; valor: Buffer } | null = null;

function obtenerLlave() {
  const origen = decodeURIComponent(new URL(process.env.DATABASE_URL ?? "").password);
  if (!origen) throw new Error("DATABASE_URL no tiene contraseña: no se puede cifrar la clave de correo.");
  if (llave?.origen !== origen) llave = { origen, valor: scryptSync(origen, "bankapp:mail.gmail", 32) };
  return llave.valor;
}

function cifrar(texto: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", obtenerLlave(), iv);
  const datos = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), datos].map((b) => b.toString("base64")).join(".");
}

function descifrar(cifrado: string) {
  const [iv, tag, datos] = cifrado.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", obtenerLlave(), iv, { authTagLength: 16 });
  d.setAuthTag(tag);
  return Buffer.concat([d.update(datos), d.final()]).toString("utf8");
}

/** Nombre del remitente; si se había guardado como "Nombre <email>", se queda con el nombre. */
function nombreRemitente(guardado = "") {
  const nombre = guardado.replace(/<.*$/, "").trim();
  return nombre && !nombre.includes("@") ? nombre : APP_NOMBRE;
}

async function leer() {
  const fila = await db.configuracion.findUnique({ where: { clave: CLAVE } });
  if (!fila) return null;
  const { cuenta, clave, servidor = SERVIDOR_DEFECTO, puerto = PUERTO_DEFECTO, remitente } = fila.valor as Guardado;
  let descifrada: string | null = null;
  try {
    descifrada = descifrar(clave);
  } catch {
    console.error("[mail:config] No se pudo descifrar la clave de correo: hay que volver a cargarla en Configuración.");
  }
  return { datos: { cuenta, servidor, puerto, remitente: nombreRemitente(remitente) }, clave: descifrada, actualizadoEn: fila.actualizadoEn };
}

/** Credenciales para enviar, o null si no hay (o la clave guardada ya no se puede leer). */
export async function credencialesMail(): Promise<CredencialesMail | null> {
  const c = await leer();
  return c?.clave ? { ...c.datos, clave: c.clave } : null;
}

/** Datos para la pantalla: nunca incluye la clave. */
export async function estadoMail() {
  const c = await leer();
  return c && { ...c.datos, claveLegible: c.clave !== null, version: c.actualizadoEn.getTime() };
}

export async function guardarCredencialesMail(user: SessionUser, nuevas: CredencialesMail) {
  const antes = await leer();
  const { cuenta, servidor, puerto, remitente } = nuevas;
  const detalle: Record<string, { antes: string | number | null; despues: string | number }> = {};
  const cambio = (campo: string, a: string | number | undefined, b: string | number) => {
    if (a !== b) detalle[campo] = { antes: a ?? null, despues: b };
  };
  cambio("cuentaGmail", antes?.datos.cuenta, cuenta);
  cambio("servidorSmtp", antes?.datos.servidor, servidor);
  cambio("puertoSmtp", antes?.datos.puerto, puerto);
  cambio("remitente", antes?.datos.remitente, remitente);
  // En la auditoría queda que la clave cambió, nunca su valor.
  if (antes?.clave !== nuevas.clave) detalle.claveGmail = { antes: antes ? "(oculta)" : null, despues: "(oculta, nueva)" };
  if (Object.keys(detalle).length === 0) return false;

  const valor: Guardado = { cuenta, servidor, puerto, remitente, clave: cifrar(nuevas.clave) };
  await db.$transaction(async (tx) => {
    await tx.configuracion.upsert({
      where: { clave: CLAVE },
      create: { clave: CLAVE, valor, actualizadoPorId: user.id },
      update: { valor, actualizadoPorId: user.id },
    });
    await audit({ usuarioId: user.id, accion: "configuracion.editar", detalle }, tx);
  });
  return true;
}
