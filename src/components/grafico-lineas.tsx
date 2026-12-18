"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

/*
 * Gráfico de líneas (SVG propio, sin librerías). Una sola escala Y; una línea
 * por serie con el color de su slot categórico (fijo por entidad); cursor que
 * se ajusta al día más cercano con tooltip de todas las series; leyenda; tabla
 * con los datos como alternativa accesible.
 */

export type SerieGrafico = { clave: string; etiqueta: string; color: number; valores: (number | null)[] };

const ALTO = 300;
const M = { arriba: 12, derecha: 16, abajo: 28, izquierda: 72 };

// Formateo propio (no Intl): debe dar exactamente lo mismo en el servidor y en el navegador.
const simbolo = (m: "ARS" | "USD") => (m === "USD" ? "US$" : "$");
const miles = (entero: string) => entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const moneda = (m: "ARS" | "USD") => ({
  format: (v: number) => {
    const [e, d] = Math.abs(v).toFixed(2).split(".");
    return `${v < 0 ? "−" : ""}${simbolo(m)} ${miles(e)},${d}`;
  },
});
const compacto = (m: "ARS" | "USD") => ({
  format: (v: number) => {
    const a = Math.abs(v);
    const [div, suf] = a >= 1e9 ? [1e9, " mil M"] : a >= 1e6 ? [1e6, " M"] : a >= 1e3 ? [1e3, " k"] : [1, ""];
    const n = Math.round((a / div) * 10) / 10;
    return `${v < 0 ? "−" : ""}${simbolo(m)} ${miles(String(Math.trunc(n)))}${n % 1 ? `,${Math.round((n % 1) * 10)}` : ""}${suf}`;
  },
});

const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const fechaLarga = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Marcas "lindas" para el eje Y (incluye el 0 si el rango lo cruza). */
function ticks(min: number, max: number, n = 5) {
  if (min === max) {
    const d = Math.abs(min) * 0.1 || 1;
    min -= d;
    max += d;
  }
  const paso0 = (max - min) / n;
  const mag = 10 ** Math.floor(Math.log10(paso0));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((p) => p >= paso0) ?? 10 * mag;
  const ini = Math.floor(min / paso) * paso;
  const fin = Math.ceil(max / paso) * paso;
  const out: number[] = [];
  for (let v = ini; v <= fin + paso / 2; v += paso) out.push(Math.round(v * 100) / 100);
  return out;
}

export function GraficoLineas({ titulo, monedaSerie, dias, series }: { titulo: string; monedaSerie: "ARS" | "USD"; dias: string[]; series: SerieGrafico[] }) {
  const cont = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(720);
  const [idx, setIdx] = useState<number | null>(null);
  const fmt = useMemo(() => moneda(monedaSerie), [monedaSerie]);
  const fmtC = useMemo(() => compacto(monedaSerie), [monedaSerie]);

  useEffect(() => {
    const el = cont.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const valores = series.flatMap((s) => s.valores.filter((v): v is number => v !== null));
  const ys = ticks(Math.min(0, ...valores), Math.max(0, ...valores));
  const yMin = ys[0];
  const yMax = ys[ys.length - 1];
  const w = ancho - M.izquierda - M.derecha;
  const h = ALTO - M.arriba - M.abajo;
  const x = (i: number) => M.izquierda + (dias.length <= 1 ? w / 2 : (i / (dias.length - 1)) * w);
  const y = (v: number) => M.arriba + h - ((v - yMin) / (yMax - yMin || 1)) * h;

  // Path por serie, cortado donde no hay dato (cuenta todavía inexistente).
  const paths = series.map((s) => {
    let d = "";
    let abierto = false;
    s.valores.forEach((v, i) => {
      if (v === null) {
        abierto = false;
        return;
      }
      d += `${abierto ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      abierto = true;
    });
    return d;
  });

  const nTicksX = Math.max(2, Math.min(8, Math.floor(w / 90)));
  const ticksX = dias.length <= 1 ? [0] : Array.from({ length: nTicksX }, (_, k) => Math.round((k * (dias.length - 1)) / (nTicksX - 1)));

  const mover = (clientX: number) => {
    const r = cont.current?.getBoundingClientRect();
    if (!r || dias.length === 0) return;
    const px = clientX - r.left - M.izquierda;
    setIdx(Math.max(0, Math.min(dias.length - 1, Math.round((px / w) * (dias.length - 1)))));
  };

  const filasTooltip =
    idx === null
      ? []
      : series
          .map((s) => ({ s, v: s.valores[idx] }))
          .filter((f): f is { s: SerieGrafico; v: number } => f.v !== null)
          .sort((a, b) => b.v - a.v);
  const tooltipIzq = idx !== null && x(idx) > ancho / 2;

  return (
    <figure className="grafico grid gap-3 rounded-xl border bg-card p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-medium">
          {titulo}
          {series.length === 1 && <span className="ml-2 text-sm font-normal text-muted-foreground">{series[0].etiqueta}</span>}
        </span>
        {series.length > 1 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda">
            {series.map((s) => (
              <li key={s.clave} className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: `var(--serie-${s.color + 1})` }} aria-hidden />
                {s.etiqueta}
              </li>
            ))}
          </ul>
        )}
      </figcaption>

      <div
        ref={cont}
        className="relative touch-pan-y select-none"
        onPointerMove={(e) => mover(e.clientX)}
        onPointerDown={(e) => mover(e.clientX)}
        onPointerLeave={() => setIdx(null)}
        tabIndex={0}
        role="img"
        aria-label={`${titulo}: evolución diaria del ${fechaLarga(dias[0] ?? "")} al ${fechaLarga(dias[dias.length - 1] ?? "")}. Usá las flechas para recorrer los días.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setIdx((i) => Math.min(dias.length - 1, (i ?? -1) + 1));
          else if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, (i ?? dias.length) - 1));
          else if (e.key === "Escape") setIdx(null);
        }}
        onBlur={() => setIdx(null)}
      >
        <svg width={ancho} height={ALTO} className="block max-w-full overflow-visible">
          {/* Grilla y eje Y (recesivos) */}
          {ys.map((v) => (
            <g key={v}>
              <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(v)} y2={y(v)} className={v === 0 ? "stroke-foreground/30" : "stroke-border"} strokeWidth={1} />
              <text x={M.izquierda - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {fmtC.format(v)}
              </text>
            </g>
          ))}
          {/* Eje X */}
          {ticksX.map((i) => (
            <text key={i} x={x(i)} y={ALTO - 8} textAnchor={i === 0 ? "start" : i === dias.length - 1 ? "end" : "middle"} className="fill-muted-foreground text-[11px] tabular-nums">
              {fechaCorta(dias[i])}
            </text>
          ))}
          {/* Líneas */}
          {series.map((s, k) => (
            <path key={s.clave} d={paths[k]} fill="none" stroke={`var(--serie-${s.color + 1})`} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {/* Puntos aislados (un día con dato entre días sin dato): sin ellos no se verían */}
          {series.map((s) =>
            s.valores.map((v, i) =>
              v !== null && (s.valores[i - 1] ?? null) === null && (s.valores[i + 1] ?? null) === null ? (
                <circle key={`${s.clave}-${i}`} cx={x(i)} cy={y(v)} r={3} fill={`var(--serie-${s.color + 1})`} />
              ) : null,
            ),
          )}
          {/* Cursor */}
          {idx !== null && (
            <g>
              <line x1={x(idx)} x2={x(idx)} y1={M.arriba} y2={M.arriba + h} className="stroke-foreground/40" strokeWidth={1} />
              {series.map((s) =>
                s.valores[idx] === null ? null : (
                  <circle key={s.clave} cx={x(idx)} cy={y(s.valores[idx]!)} r={4.5} fill={`var(--serie-${s.color + 1})`} className="stroke-card" strokeWidth={2} />
                ),
              )}
            </g>
          )}
        </svg>

        {idx !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
            style={tooltipIzq ? { right: ancho - x(idx) + 12 } : { left: x(idx) + 12 }}
          >
            <p className="mb-1 text-muted-foreground">{fechaLarga(dias[idx])}</p>
            {filasTooltip.length === 0 && <p className="text-muted-foreground">Sin datos</p>}
            <ul className="grid gap-0.5">
              {filasTooltip.map(({ s, v }) => (
                <li key={s.clave} className="flex items-center gap-2">
                  <span className="inline-block h-0.5 w-3 shrink-0 rounded-full" style={{ background: `var(--serie-${s.color + 1})` }} aria-hidden />
                  <span className={`font-semibold tabular-nums ${v < 0 ? "text-red-700 dark:text-red-400" : "text-foreground"}`}>{fmt.format(v)}</span>
                  {series.length > 1 && <span className="truncate text-muted-foreground">{s.etiqueta}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <details className="group text-sm">
        <summary className="flex w-fit list-none items-center gap-1 text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          Ver datos en tabla
        </summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-lg border">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-muted">
              <tr>
                <th className="px-2 py-1.5 text-left font-medium">Fecha</th>
                {series.map((s) => (
                  <th key={s.clave} className="px-2 py-1.5 text-right font-medium">{s.etiqueta}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dias
                .map((d, i) => ({ d, i }))
                .reverse()
                .map(({ d, i }) => (
                  <tr key={d} className="border-t">
                    <td className="px-2 py-1 whitespace-nowrap tabular-nums">{fechaLarga(d)}</td>
                    {series.map((s) => (
                      <td key={s.clave} className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
                        {s.valores[i] === null ? "—" : fmt.format(s.valores[i]!)}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
