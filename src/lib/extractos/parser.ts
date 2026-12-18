// Parser de extractos bancarios a partir de las filas del PDF.
// Es "tabular": cada banco se describe con una configuración (marcadores de
// sección y de cierre). El importe y el saldo se reconocen por su formato y
// posición; la validación de saldos detecta cualquier lectura errónea.

import type { Fila } from "./pdf";

export type LineaExtracto = {
  orden: number;
  fecha: string; // YYYY-MM-DD
  referencia: string | null; // comprobante
  concepto: string;
  detalle: string | null; // línea adicional (destinatario, comercio, etc.)
  importe: string; // con signo: "+1234.56" / "-1234.56"
  saldo: string | null;
  pagina: number;
};

export type SeccionExtracto = {
  moneda: "ARS" | "USD";
  saldoInicial: string | null;
  saldoFinal: string | null;
  lineas: LineaExtracto[];
};

export type ResultadoParser = {
  banco: string;
  formato: string;
  cuenta: string | null;
  cbu: string | null;
  desde: string | null;
  hasta: string | null;
  secciones: SeccionExtracto[];
  advertencias: string[];
};

export type ConfigBanco = {
  id: string;
  banco: string;
  /** Devuelve true si el texto completo corresponde a este formato. */
  detecta: (textoCompleto: string) => boolean;
  /** Inicio de sección de movimientos y su moneda. */
  inicioSeccion: { regex: RegExp; moneda: "ARS" | "USD" }[];
  /** Fila que cierra la sección (el saldo final suele estar en ella). */
  finSeccion: RegExp;
  /** Filas que también cortan la lectura (otra parte del resumen). */
  corte: RegExp[];
  saldoInicial: RegExp;
  encabezadoTabla: RegExp;
};

const RE_FECHA = /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/;
const RE_IMPORTE = /^(-)?\s?(U\$S|US\$|\$)\s?(-)?\s?(\d{1,3}(?:\.\d{3})*,\d{2})$/;
const RE_REFERENCIA = /^\d{3,}$/;

export function fechaISO(s: string): string | null {
  const m = RE_FECHA.exec(s);
  if (!m) return null;
  const anio = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${anio}-${m[2]}-${m[1]}`;
}

/** "-$ 1.234,56" → "-1234.56"; null si no es un importe. */
export function importeTexto(s: string): string | null {
  const m = RE_IMPORTE.exec(s.trim());
  if (!m) return null;
  const neg = !!(m[1] || m[3]);
  const n = m[4].replace(/\./g, "").replace(",", ".");
  return `${neg ? "-" : ""}${n}`;
}

/** Suma exacta de importes en centavos (evita errores de punto flotante). */
export const aCentavos = (s: string) => {
  const neg = s.startsWith("-");
  const [e, d = ""] = s.replace(/^[-+]/, "").split(".");
  const c = BigInt(e) * BigInt(100) + BigInt((d + "00").slice(0, 2));
  return neg ? -c : c;
};
export const deCentavos = (c: bigint) => {
  const neg = c < BigInt(0);
  const a = neg ? -c : c;
  return `${neg ? "-" : ""}${a / BigInt(100)}.${String(a % BigInt(100)).padStart(2, "0")}`;
};

export function parsear(filas: Fila[], cfg: ConfigBanco): ResultadoParser {
  const todo = filas.map((f) => f.texto).join("\n");
  const advertencias: string[] = [];
  const res: ResultadoParser = {
    banco: cfg.banco,
    formato: cfg.id,
    cuenta: /Cuenta\s+(\d[\d\-/]+)/.exec(todo)?.[1] ?? null,
    cbu: /CBU:?\s*(\d{22})/.exec(todo)?.[1] ?? null,
    desde: fechaISO(/Desde:\s*(\d{2}\/\d{2}\/\d{2,4})/.exec(todo)?.[1] ?? ""),
    hasta: fechaISO(/Hasta:\s*(\d{2}\/\d{2}\/\d{2,4})/.exec(todo)?.[1] ?? ""),
    secciones: [],
    advertencias,
  };

  let seccion: SeccionExtracto | null = null;
  let ultima: LineaExtracto | null = null;
  let orden = 0;

  for (const fila of filas) {
    const inicio = cfg.inicioSeccion.find((i) => i.regex.test(fila.texto));
    if (inicio) {
      seccion = { moneda: inicio.moneda, saldoInicial: null, saldoFinal: null, lineas: [] };
      res.secciones.push(seccion);
      ultima = null;
      continue;
    }
    if (!seccion) continue;
    if (cfg.corte.some((r) => r.test(fila.texto))) {
      seccion = null;
      ultima = null;
      continue;
    }
    if (cfg.encabezadoTabla.test(fila.texto)) continue;

    const importes = fila.items.map((i) => ({ x: i.x, v: importeTexto(i.s) })).filter((i) => i.v !== null) as { x: number; v: string }[];

    if (cfg.finSeccion.test(fila.texto)) {
      seccion.saldoFinal = importes.at(-1)?.v ?? null;
      seccion = null;
      ultima = null;
      continue;
    }
    if (cfg.saldoInicial.test(fila.texto)) {
      seccion.saldoInicial = importes.at(-1)?.v ?? null;
      continue;
    }

    const fecha = fila.items[0] ? fechaISO(fila.items[0].s) : null;
    if (fecha) {
      // Fila de movimiento: fecha, [comprobante], concepto, importe(s), saldo (el de más a la derecha).
      const textos = fila.items.slice(1).filter((i) => importeTexto(i.s) === null);
      const referencia = textos[0] && RE_REFERENCIA.test(textos[0].s) ? textos.shift()!.s : null;
      const concepto = textos.map((t) => t.s).join(" ");
      if (importes.length < 1) {
        advertencias.push(`Página ${fila.pagina}: fila con fecha pero sin importe ("${fila.texto.slice(0, 60)}"). Se omitió.`);
        continue;
      }
      const saldo = importes.length >= 2 ? importes.at(-1)!.v : null;
      const movs = importes.length >= 2 ? importes.slice(0, -1) : importes;
      // Puede haber más de una columna de importe (p.ej. cuenta sueldo / cuenta corriente):
      // se toman las no nulas.
      const noCero = movs.filter((m) => aCentavos(m.v) !== BigInt(0));
      if (noCero.length !== 1) {
        advertencias.push(`Página ${fila.pagina}: no se pudo determinar un único importe en "${fila.texto.slice(0, 60)}".`);
      }
      const imp = noCero[0]?.v ?? movs[0].v;
      ultima = {
        orden: ++orden,
        fecha,
        referencia,
        concepto,
        detalle: null,
        importe: imp.startsWith("-") ? imp : `+${imp}`,
        saldo,
        pagina: fila.pagina,
      };
      seccion.lineas.push(ultima);
      continue;
    }

    // Fila sin fecha ni importes inmediatamente debajo de un movimiento: es su detalle.
    if (ultima && importes.length === 0 && fila.items.length > 0 && fila.items[0].x > 60) {
      ultima.detalle = ultima.detalle ? `${ultima.detalle} ${fila.texto}` : fila.texto;
    }
  }

  // Secciones vacías ("No tenés movimientos en dólares") no se informan.
  res.secciones = res.secciones.filter((s) => s.lineas.length > 0 || s.saldoInicial !== null);
  return res;
}

export type ResultadoValidacion = {
  ok: boolean;
  /** Índices (en `lineas`) cuyo saldo no coincide con el acumulado. */
  lineasConError: number[];
  saldoCalculado: string | null;
  mensaje: string;
};

/**
 * Valida que saldo inicial + importes reproduzca el saldo de cada línea y el
 * saldo final. Cualquier línea omitida, duplicada o mal leída hace que no cierre.
 */
export function validarSeccion(s: Pick<SeccionExtracto, "saldoInicial" | "saldoFinal"> & { lineas: Pick<LineaExtracto, "importe" | "saldo">[] }): ResultadoValidacion {
  if (s.saldoInicial === null) {
    return { ok: false, lineasConError: [], saldoCalculado: null, mensaje: "No se encontró el saldo inicial." };
  }
  let acum = aCentavos(s.saldoInicial);
  const errores: number[] = [];
  s.lineas.forEach((l, i) => {
    acum += aCentavos(l.importe);
    if (l.saldo !== null && aCentavos(l.saldo) !== acum) {
      errores.push(i);
      acum = aCentavos(l.saldo); // se re-sincroniza para no arrastrar el error
    }
  });
  const calculado = deCentavos(acum);
  const finalOk = s.saldoFinal === null || aCentavos(s.saldoFinal) === acum;
  const ok = errores.length === 0 && finalOk && s.saldoFinal !== null;
  const mensaje = ok
    ? "Los saldos cierran: saldo inicial + movimientos = saldo final."
    : [
        errores.length ? `${errores.length} línea(s) con saldo que no coincide.` : "",
        s.saldoFinal === null ? "No se encontró el saldo final." : !finalOk ? `El saldo final del extracto (${s.saldoFinal}) no coincide con el calculado (${calculado}).` : "",
      ]
        .filter(Boolean)
        .join(" ");
  return { ok, lineasConError: errores, saldoCalculado: calculado, mensaje };
}
