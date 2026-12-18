// Formatos de extracto soportados. Para agregar un banco: sumar una
// configuración y probarla con un PDF real (la validación de saldos confirma
// que la lectura es correcta).

import type { ConfigBanco } from "./parser";

export const SANTANDER: ConfigBanco = {
  id: "santander-resumen-cuenta",
  banco: "Santander",
  detecta: (t) => /Banco Santander Argentina/i.test(t) && /Mi resumen de cuenta/i.test(t),
  inicioSeccion: [
    { regex: /^Movimientos en pesos$/i, moneda: "ARS" },
    { regex: /^Movimientos en d[oó]lares$/i, moneda: "USD" },
  ],
  finSeccion: /^Saldo total\b/i,
  corte: [/^No ten[eé]s movimientos/i, /^Resumen de tus productos/i, /^As[ií] usaste tu dinero/i, /^Total:/i],
  saldoInicial: /\bSaldo Inicial\b/i,
  encabezadoTabla: /^Fecha\b.*\bSaldo\b/i,
};

export const FORMATOS: ConfigBanco[] = [SANTANDER];

export function detectarFormato(textoCompleto: string) {
  return FORMATOS.find((f) => f.detecta(textoCompleto)) ?? null;
}
