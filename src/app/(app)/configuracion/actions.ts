"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermiso } from "@/lib/auth/guards";
import { zodErrors, type FormState } from "@/lib/forms";
import { probarCredenciales } from "@/lib/mail";
import { credencialesMail, guardarCredencialesMail } from "@/lib/mail-config";

const correoSchema = z.object({
  cuenta: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email inválido")),
  // Google muestra la contraseña de aplicación en grupos separados por espacios.
  clave: z
    .string()
    .max(200, "Máximo 200 caracteres")
    .transform((c) => c.replace(/\s/g, "")),
  servidor: z
    .string()
    .trim()
    .toLowerCase()
    .max(253, "Máximo 253 caracteres")
    .regex(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/, "Servidor inválido (ej: smtp.gmail.com)"),
  puerto: z
    .string()
    .trim()
    .regex(/^\d{1,5}$/, "Puerto inválido")
    .transform(Number)
    .refine((p) => p >= 1 && p <= 65535, "Puerto inválido"),
  remitente: z
    .string()
    .trim()
    .min(1, "Requerido")
    .max(100, "Máximo 100 caracteres")
    .regex(/^[^<>@]*$/, "Poné solo el nombre: el email se agrega solo"),
});

/** Guarda la cuenta y el servidor para los envíos, después de comprobar que funciona. */
export async function guardarCorreo(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("configuracion.gestionar");
  const r = correoSchema.safeParse(
    Object.fromEntries(["cuenta", "clave", "servidor", "puerto", "remitente"].map((k) => [k, fd.get(k) ?? ""])),
  );
  if (!r.success) return zodErrors(r.error);
  const datos = r.data;
  if (!datos.clave) {
    const actual = await credencialesMail();
    // La clave guardada solo vale para su cuenta y su servidor: no se manda a otro sin volver a escribirla.
    if (!actual || actual.cuenta !== datos.cuenta || actual.servidor !== datos.servidor)
      return { error: "Revisá los datos ingresados.", fieldErrors: { clave: ["Al cambiar la cuenta o el servidor hay que ingresar la clave"] } };
    datos.clave = actual.clave;
  }
  const error = await probarCredenciales(datos);
  if (error) return { error };
  const cambio = await guardarCredencialesMail(user, datos);
  revalidatePath("/configuracion");
  return { ok: true, message: cambio ? "Correo guardado. La conexión funciona." : "No hubo cambios. La conexión funciona." };
}
