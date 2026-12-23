import { z } from "zod";
import { fecha, idParam, importe, texto, textoOpcional } from "@/lib/zod-helpers";
import { MEDIOS_SIN_COMPROBANTE } from "./labels";

const fechaOpcional = z
  .string()
  .optional()
  .transform((v) => v || undefined)
  .pipe(fecha.optional());

/**
 * Datos de un movimiento tal como llegan del formulario. Las reglas que
 * dependen del tipo y del medio de pago se validan en `superRefine`.
 */
export const movimientoSchema = z
  .object({
    tipo: z.enum(["INGRESO", "EGRESO"], { error: "Elegí ingreso o egreso" }),
    cuentaMonedaId: z.preprocess((v) => (v === "" || v == null ? undefined : v), idParam.optional()),
    cuentaContableId: z.preprocess((v) => (v === "" || v == null ? undefined : v), idParam.optional()),
    fecha,
    importe: importe.refine((v) => Number(v) > 0, "El importe debe ser mayor a cero"),
    detalle: texto("Ingresá el detalle", 300),
    medioPago: z.enum(["EFECTIVO", "CHEQUE", "TRANSFERENCIA", "DEBITO_AUTOMATICO", "GASTO_BANCARIO"], {
      error: "Elegí el medio de pago",
    }),
    chequeTipo: z.enum(["FISICO", "ELECTRONICO"]).optional().or(z.literal("").transform(() => undefined)),
    numeroCheque: textoOpcional(30),
    fechaPago: fechaOpcional, // cheque: fecha de pago (original mientras está pendiente)
    fechaPagoEfectiva: fechaOpcional, // cheque aprobado: solo se edita la efectiva
    clienteId: z.preprocess((v) => (v === "" || v == null ? null : v), idParam.nullable()),
    // El movimiento es anterior a la tabla de clientes y ya tiene su código (lo verifica el servicio).
    clienteAnterior: z.any().transform((v) => v === "1"),
    numeroRecibo: textoOpcional(30),
    numeroOrdenPago: textoOpcional(30),
    observaciones: textoOpcional(2000),
  })
  .superRefine((d, ctx) => {
    const req = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (!d.cuentaMonedaId) req("cuentaMonedaId", "Elegí la cuenta");
    if (!d.cuentaContableId) req("cuentaContableId", "Elegí la cuenta contable");

    if (d.medioPago === "CHEQUE") {
      if (!d.chequeTipo) req("chequeTipo", "Indicá si es físico o electrónico");
      if (!d.numeroCheque) req("numeroCheque", "Ingresá el número de cheque");
      if (!d.fechaPago && !d.fechaPagoEfectiva) req("fechaPago", "Ingresá la fecha de pago del cheque");
    }

    if (!MEDIOS_SIN_COMPROBANTE.includes(d.medioPago)) {
      if (d.tipo === "INGRESO") {
        // El recibo es opcional: se puede completar al conciliar o después, en el maestro.
        if (d.clienteId === null && !d.clienteAnterior) req("clienteId", "Elegí el cliente o creá uno nuevo");
      } else if (!d.numeroOrdenPago) {
        req("numeroOrdenPago", "Ingresá el número de orden de pago");
      }
    }
  });

export type MovimientoInput = z.infer<typeof movimientoSchema>;

/** Lee el FormData del formulario de movimientos. */
export function leerMovimientoForm(fd: FormData) {
  const g = (k: string) => {
    const v = fd.get(k);
    return v === null ? undefined : String(v);
  };
  return movimientoSchema.safeParse({
    tipo: g("tipo"),
    cuentaMonedaId: g("cuentaMonedaId") ?? "",
    cuentaContableId: g("cuentaContableId") ?? "",
    fecha: g("fecha") ?? "",
    importe: g("importe") ?? "",
    detalle: g("detalle") ?? "",
    medioPago: g("medioPago"),
    chequeTipo: g("chequeTipo") ?? "",
    numeroCheque: g("numeroCheque"),
    fechaPago: g("fechaPago"),
    fechaPagoEfectiva: g("fechaPagoEfectiva"),
    clienteId: g("clienteId"),
    clienteAnterior: g("clienteAnterior"),
    numeroRecibo: g("numeroRecibo"),
    numeroOrdenPago: g("numeroOrdenPago"),
    observaciones: g("observaciones"),
  });
}
