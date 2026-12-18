import "server-only";
import nodemailer from "nodemailer";
import { APP_DESCRIPCION, APP_NOMBRE } from "@/lib/marca";
import { LOGO_PNG_BASE64 } from "@/lib/mail-logo";
import { credencialesMail, type CredencialesMail } from "@/lib/mail-config";

type Mail = { to: string; subject: string; text: string; html?: string };

/** Contenido de un email: se arma la versión HTML (con logo) y la de texto plano. */
export type ContenidoMail = {
  saludo: string;
  parrafos: string[];
  boton?: { texto: string; url: string };
  nota?: string;
};

const LOGO_CID = "logo@bankapp";

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Email con el logo y los colores de la app (tablas e estilos en línea: lo que entienden los clientes de correo). */
export function plantilla(c: ContenidoMail): { text: string; html: string } {
  const text = [c.saludo, ...c.parrafos, c.boton && `${c.boton.texto}:\n${c.boton.url}`, c.nota].filter(Boolean).join("\n\n") + "\n";
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#1f2937">${esc(t).replace(/\n/g, "<br>")}</p>`;
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(APP_NOMBRE)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;border:1px solid #e5e7eb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<tr><td style="padding:24px 28px 8px;border-bottom:3px solid #0aa88f">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:10px;vertical-align:middle"><img src="cid:${LOGO_CID}" width="40" height="40" alt="" style="display:block;border:0"></td>
<td style="vertical-align:middle;font-size:24px;font-weight:700;letter-spacing:-0.3px"><span style="color:#0b3a82">Bank</span><span style="color:#0aa88f">App</span></td>
</tr></table>
<p style="margin:6px 0 16px;font-size:12px;color:#6b7280">${esc(APP_DESCRIPCION)}</p>
</td></tr>
<tr><td style="padding:24px 28px 8px">
${p(c.saludo)}
${c.parrafos.map(p).join("\n")}
${
  c.boton
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="border-radius:8px;background:#0b56bd">
<a href="${esc(c.boton.url)}" style="display:inline-block;padding:11px 20px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${esc(c.boton.texto)}</a>
</td></tr></table>
<p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:#6b7280">Si el botón no funciona, copiá este link en el navegador:<br><a href="${esc(c.boton.url)}" style="color:#0b56bd;word-break:break-all">${esc(c.boton.url)}</a></p>`
    : ""
}
${c.nota ? `<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#6b7280">${esc(c.nota)}</p>` : ""}
</td></tr>
<tr><td style="padding:14px 28px 20px;border-top:1px solid #eef0f3;font-size:11px;color:#9ca3af">Mensaje automático de ${esc(APP_NOMBRE)}. No respondas este email.</td></tr>
</table>
</td></tr></table>
</body></html>`;
  return { text, html };
}

function crearTransport({ cuenta, clave, servidor, puerto }: CredencialesMail) {
  return nodemailer.createTransport({
    host: servidor,
    port: puerto,
    // 465 cifra desde el inicio; en los demás (587) se exige STARTTLS para no mandar la clave sin cifrar.
    secure: puerto === 465,
    requireTLS: puerto !== 465,
    auth: { user: cuenta, pass: clave },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

/** Prueba el ingreso al servidor de correo sin enviar nada. Devuelve el error a mostrar, o null si funciona. */
export async function probarCredenciales(c: CredencialesMail): Promise<string | null> {
  try {
    await crearTransport(c).verify();
    return null;
  } catch (e) {
    console.error("[mail:prueba]", e instanceof Error ? e.message : e);
    return (e as { code?: string }).code === "EAUTH"
      ? "El servidor rechazó la cuenta o la clave. En Gmail tiene que ser una contraseña de aplicación, no la clave común."
      : `No se pudo conectar con ${c.servidor}:${c.puerto}. Revisá el servidor, el puerto y la conexión a internet.`;
  }
}

/**
 * Envía un email desde la cuenta cargada en Configuración. Si no hay una, lo
 * escribe en la consola del servidor en vez de enviarlo.
 */
export async function sendMail(mail: Mail): Promise<{ enviado: boolean }> {
  try {
    const credenciales = await credencialesMail();
    if (!credenciales) {
      console.log(`[mail:sin-configurar] Para: ${mail.to}\nAsunto: ${mail.subject}\n\n${mail.text}\n`);
      return { enviado: false };
    }
    await crearTransport(credenciales).sendMail({
      // Queda "BankApp <cuenta@gmail.com>".
      from: { name: credenciales.remitente, address: credenciales.cuenta },
      ...mail,
      // El logo va adjunto "en línea": se ve aunque la app no sea accesible desde internet.
      attachments: mail.html?.includes(`cid:${LOGO_CID}`)
        ? [{ filename: "bankapp.png", content: Buffer.from(LOGO_PNG_BASE64, "base64"), cid: LOGO_CID, contentType: "image/png" }]
        : [],
    });
    return { enviado: true };
  } catch (e) {
    // Un fallo de SMTP (clave inválida, sin red) no debe romper la operación
    // que disparó el email; queda en el log del servidor.
    console.error(`[mail:error] No se pudo enviar a ${mail.to}:`, e instanceof Error ? e.message : e);
    return { enviado: false };
  }
}

export function appUrl(path: string) {
  return new URL(path, process.env.APP_URL ?? "http://localhost:3000").toString();
}
