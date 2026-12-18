import { z } from "zod";

/** Texto requerido, con trim. */
export const texto = (msg = "Requerido", max = 200) =>
  z.string().trim().min(1, msg).max(max, `Máximo ${max} caracteres`);

/** Texto opcional: "" → null. */
export const textoOpcional = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : null));

/** Checkbox nativo: "on" → true, ausente → false. */
export const checkbox = z.any().transform((v) => v === "on" || v === "true" || v === true);

/**
 * Importe en formato argentino o internacional → string decimal "1234.56".
 * Acepta "1.234,56", "1234,56", "2.500" (= 2500), "1234.56", "-500".
 */
export const importe = z
  .string()
  .trim()
  .transform((s, ctx) => {
    let t = s.replace(/\s|\$/g, "");
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    // "2.500" o "1.250.000" sin coma: los puntos son separadores de miles.
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    if (!/^-?\d+(\.\d{1,2})?$/.test(t)) {
      ctx.addIssue({ code: "custom", message: "Importe inválido (ej: 1.234,56)" });
      return z.NEVER;
    }
    // Normaliza a 2 decimales sin pasar por float: "1500.5" → "1500.50"
    const [entero, dec = ""] = t.split(".");
    return `${entero}.${dec.padEnd(2, "0")}`;
  });

/** Fecha de <input type="date"> → Date a las 00:00 UTC. */
export const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
  .transform((s) => new Date(`${s}T00:00:00Z`));

/** CUIT: 11 dígitos, se aceptan guiones. */
export const cuitOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.replace(/\D/g, "") : null))
  .refine((v) => v === null || v.length === 11, "El CUIT debe tener 11 dígitos");

/** CBU: 22 dígitos. */
export const cbuOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.replace(/\D/g, "") : null))
  .refine((v) => v === null || v.length === 22, "El CBU debe tener 22 dígitos");

export const idParam = z.coerce.number().int().positive();
