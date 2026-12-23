// Etiquetas y helpers puros (usables en cliente y servidor).

export const TIPO_LABEL = { INGRESO: "Ingreso", EGRESO: "Egreso" } as const;

export const MEDIO_LABEL = {
  EFECTIVO: "Efectivo",
  CHEQUE: "Cheque",
  TRANSFERENCIA: "Transferencia",
  DEBITO_AUTOMATICO: "Débito automático",
  GASTO_BANCARIO: "Gasto bancario",
} as const;

export const CHEQUE_LABEL = { FISICO: "Físico", ELECTRONICO: "Electrónico (eCheq)" } as const;

export const CHEQUE_ESTADO_LABEL = { PENDIENTE: "En cartera", IMPUTADO: "Imputado", RECHAZADO: "Rechazado" } as const;

export const ESTADO_LABEL = {
  PENDIENTE: "Pendiente de control",
  APROBADO: "Aprobado",
  RECHAZADO: "Rechazado",
} as const;

export const ACCION_HISTORIAL_LABEL = {
  CREACION: "Alta",
  EDICION: "Edición",
  APROBACION: "Aprobación",
  RECHAZO: "Rechazo",
  REENVIO: "Reenvío a control",
  CHEQUE_IMPUTADO: "Cheque imputado en la cuenta",
  CHEQUE_REPROGRAMADO: "Cheque reprogramado",
  CHEQUE_A_CARTERA: "Cheque vuelto a cartera",
  CHEQUE_RECHAZADO: "Cheque rechazado",
  CONCILIACION: "Conciliado con el extracto",
  DESCONCILIACION: "Conciliación deshecha",
} as const;

export type MedioPago = keyof typeof MEDIO_LABEL;

/** Medios que no tienen comprobante propio (recibo / orden de pago). */
export const MEDIOS_SIN_COMPROBANTE: MedioPago[] = ["DEBITO_AUTOMATICO", "GASTO_BANCARIO"];

/** Nombre del día de una fecha de negocio (guardada a las 00:00 UTC). */
export function nombreDia(d: Date) {
  const s = d.toLocaleDateString("es-AR", { timeZone: "UTC", weekday: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Nombre del día a partir de "YYYY-MM-DD". */
export function nombreDiaISO(iso: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? nombreDia(new Date(`${iso}T00:00:00Z`)) : "";
}

/** Fecha de hoy en Argentina como "YYYY-MM-DD". */
export function hoyISO() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}

/** Etiquetas legibles para los campos que aparecen en el historial. */
export const CAMPO_LABEL: Record<string, string> = {
  tipo: "Tipo",
  cuentaMonedaId: "Cuenta",
  cuentaContableId: "Cuenta contable",
  fecha: "Fecha",
  importe: "Importe",
  detalle: "Detalle",
  detalleOriginal: "Detalle original",
  medioPago: "Medio de pago",
  chequeTipo: "Tipo de cheque",
  numeroCheque: "N° de cheque",
  fechaPagoOriginal: "Fecha de pago original",
  fechaPagoEfectiva: "Fecha de pago efectiva",
  clienteId: "Cliente",
  codigoCliente: "Código de cliente",
  numeroRecibo: "N° de recibo",
  numeroOrdenPago: "N° de orden de pago",
  observaciones: "Observaciones",
  estadoControl: "Estado",
  motivoRechazo: "Motivo de rechazo",
  chequeEstado: "Estado del cheque",
  chequeRechazadoEn: "Fecha de rechazo del cheque",
  chequeMotivo: "Motivo de rechazo del cheque",
  detalleExtracto: "Detalle en el extracto",
  estadoConciliacion: "Conciliación",
};

/** Cliente de un ingreso: su nombre o, en los movimientos viejos, el código que se había cargado. */
export function textoCliente(m: { cliente?: { nombre: string } | null; codigoCliente: number | null }) {
  return m.cliente?.nombre ?? (m.codigoCliente != null ? `Cliente ${m.codigoCliente}` : null);
}
