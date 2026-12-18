// Helpers puros (cliente y servidor) para el calendario de cuotas.

/**
 * Fechas mensuales a partir de la primera ("YYYY-MM-DD"). Si el día no existe
 * en un mes (p.ej. 31 en febrero), se usa el último día de ese mes.
 */
export function fechasMensuales(primera: string, cantidad: number): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(primera);
  if (!m || cantidad < 1) return [];
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const out: string[] = [];
  for (let i = 0; i < cantidad; i++) {
    const y = anio + Math.floor((mes + i) / 12);
    const mo = (mes + i) % 12;
    const ultimo = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    out.push(new Date(Date.UTC(y, mo, Math.min(dia, ultimo))).toISOString().slice(0, 10));
  }
  return out;
}

export const TIPO_COMPROMISO_LABEL = { PRESTAMO: "Préstamo", LEASING: "Leasing", OTRO: "Otro previsto" } as const;
export const ESTADO_COMPROMISO_LABEL = { ACTIVO: "Activo", FINALIZADO: "Finalizado", CANCELADO: "Cancelado" } as const;
export const ESTADO_CUOTA_LABEL = { PROYECTADA: "Proyectada", PAGADA: "Pagada", ANULADA: "Anulada" } as const;

/** Medios de pago admitidos para cuotas (sin cheques: se gestionan aparte). */
export const MEDIOS_CUOTA = ["DEBITO_AUTOMATICO", "TRANSFERENCIA", "EFECTIVO"] as const;
