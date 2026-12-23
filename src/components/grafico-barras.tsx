"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

/*
 * Gráfico de barras verticales (SVG propio, sin librerías). Cada barra es el
 * saldo al cierre de un período (no una suma): día, semana, mes o trimestre, el
 * más fino que entre en el ancho disponible. Una sola escala Y desde cero; una
 * barra por serie con el color de su slot categórico (fijo por entidad);
 * tooltip por período con todas las series; leyenda; tabla con los datos
 * diarios como alternativa accesible. "Hoy" siempre tiene su propia barra: lo
 * posterior es proyectado y se dibuja más claro y con borde.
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

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

type Paso = "dia" | "semana" | "mes" | "trimestre";
const PASOS: Paso[] = ["dia", "semana", "mes", "trimestre"];
const PASO_LABEL: Record<Paso, string> = { dia: "cada día", semana: "cada semana", mes: "cada mes", trimestre: "cada trimestre" };

/** ¿El día es el último de su período? (las semanas cierran el domingo) */
function cierra(iso: string, paso: Paso) {
  if (paso === "dia") return true;
  const maniana = new Date(`${iso}T00:00:00Z`);
  maniana.setUTCDate(maniana.getUTCDate() + 1);
  if (paso === "semana") return maniana.getUTCDay() === 1;
  return maniana.getUTCDate() === 1 && (paso === "mes" || maniana.getUTCMonth() % 3 === 0);
}

/** Índices de los días de cierre. Hoy y el último día del rango siempre cierran. */
const cierres = (dias: string[], hoy: string, paso: Paso) => dias.flatMap((d, i) => (cierra(d, paso) || d === hoy || i === dias.length - 1 ? [i] : []));

function etiquetaPeriodo(iso: string, paso: Paso) {
  const mes = Number(iso.slice(5, 7)) - 1;
  if (paso === "mes") return `${MESES[mes]} ${iso.slice(2, 4)}`;
  if (paso === "trimestre") return `T${Math.floor(mes / 3) + 1} ${iso.slice(2, 4)}`;
  return fechaCorta(iso);
}

/** Barra desde la línea de cero, con las puntas redondeadas solo del lado del valor. */
function barra(x: number, ancho: number, y0: number, y1: number) {
  const r = Math.min(4, ancho / 2, Math.abs(y1 - y0));
  const s = y1 < y0 ? 1 : -1; // 1: positiva (hacia arriba)
  return `M${x},${y0}V${y1 + s * r}Q${x},${y1} ${x + r},${y1}H${x + ancho - r}Q${x + ancho},${y1} ${x + ancho},${y1 + s * r}V${y0}Z`;
}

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

export function GraficoBarras({ titulo, monedaSerie, dias, hoy, series }: { titulo: string; monedaSerie: "ARS" | "USD"; dias: string[]; hoy: string; series: SerieGrafico[] }) {
  const cont = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(720);
  const [idxCrudo, setIdx] = useState<number | null>(null); // período señalado
  const fmt = useMemo(() => moneda(monedaSerie), [monedaSerie]);
  const fmtC = useMemo(() => compacto(monedaSerie), [monedaSerie]);

  useEffect(() => {
    const el = cont.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const w = ancho - M.izquierda - M.derecha;
  const h = ALTO - M.arriba - M.abajo;
  // El período más fino en que cada barra tiene al menos 4 px más su separación.
  const paso = PASOS.find((p) => cierres(dias, hoy, p).length * (series.length * 6 + 8) <= w) ?? "trimestre";
  const grupos = useMemo(() => cierres(dias, hoy, paso), [dias, hoy, paso]);

  const valores = series.flatMap((s) => grupos.map((i) => s.valores[i]).filter((v): v is number => v !== null));
  const ys = ticks(Math.min(0, ...valores), Math.max(0, ...valores));
  const yMin = ys[0];
  const yMax = ys[ys.length - 1];
  const banda = w / Math.max(1, grupos.length);
  const centro = (g: number) => M.izquierda + banda * (g + 0.5);
  const gap = 2;
  const anchoBarra = Math.max(1, Math.min(28, (banda * 0.8 - gap * (series.length - 1)) / series.length));
  const anchoGrupo = anchoBarra * series.length + gap * (series.length - 1);
  const y = (v: number) => M.arriba + h - ((v - yMin) / (yMax - yMin || 1)) * h;

  const hayProyectado = dias.length > 0 && dias[dias.length - 1] > hoy;
  const esProyectado = (i: number) => dias[i] > hoy;

  // Etiquetas del eje X: primero "Hoy", después las que entren sin pisarse.
  const gHoy = grupos.findIndex((i) => dias[i] === hoy);
  const etiquetasX: number[] = [];
  for (const g of [...(gHoy >= 0 ? [gHoy] : []), ...grupos.keys()]) {
    if (etiquetasX.every((o) => Math.abs(centro(o) - centro(g)) >= 46)) etiquetasX.push(g);
  }

  const mover = (clientX: number) => {
    const r = cont.current?.getBoundingClientRect();
    if (!r || grupos.length === 0) return;
    const px = clientX - r.left - M.izquierda;
    setIdx(Math.max(0, Math.min(grupos.length - 1, Math.floor(px / banda))));
  };

  // Al cambiar el ancho o los filtros puede haber menos períodos que antes.
  const idx = idxCrudo !== null && idxCrudo < grupos.length ? idxCrudo : null;
  const filasTooltip =
    idx === null
      ? []
      : series
          .map((s) => ({ s, v: s.valores[grupos[idx]] }))
          .filter((f): f is { s: SerieGrafico; v: number } => f.v !== null)
          .sort((a, b) => b.v - a.v);
  const tooltipIzq = idx !== null && centro(idx) > ancho / 2;

  return (
    <figure className="grafico grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-card p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-medium">
          {titulo}
          {series.length === 1 && <span className="ml-2 text-sm font-normal text-muted-foreground">{series[0].etiqueta}</span>}
        </span>
        <span className="order-last w-full text-xs text-muted-foreground">
          Saldo al cierre de {PASO_LABEL[paso]}.{hayProyectado && " Barra llena: saldo real. Barra clara con borde: saldo proyectado."}
        </span>
        {series.length > 1 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda">
            {series.map((s) => (
              <li key={s.clave} className="flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-[3px]" style={{ background: `var(--serie-${s.color + 1})` }} aria-hidden />
                {s.etiqueta}
              </li>
            ))}
          </ul>
        )}
      </figcaption>

      <div
        ref={cont}
        className="relative min-w-0 touch-pan-y select-none"
        onPointerMove={(e) => mover(e.clientX)}
        onPointerDown={(e) => mover(e.clientX)}
        onPointerLeave={() => setIdx(null)}
        tabIndex={0}
        role="img"
        aria-label={`${titulo}: saldo al cierre de ${PASO_LABEL[paso]}, del ${fechaLarga(dias[0] ?? "")} al ${fechaLarga(dias[dias.length - 1] ?? "")}. Usá las flechas para recorrer los períodos.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setIdx((i) => Math.min(grupos.length - 1, (i ?? -1) + 1));
          else if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, (i ?? grupos.length) - 1));
          else if (e.key === "Escape") setIdx(null);
        }}
        onBlur={() => setIdx(null)}
      >
        <svg width={ancho} height={ALTO} viewBox={`0 0 ${ancho} ${ALTO}`} className="block max-w-full overflow-visible">
          {/* Período señalado */}
          {idx !== null && <rect x={M.izquierda + banda * idx} y={M.arriba} width={banda} height={h} className="fill-muted" />}
          {/* Grilla y eje Y (recesivos) */}
          {ys.map((v) => (
            <g key={v}>
              <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
              <text x={M.izquierda - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {fmtC.format(v)}
              </text>
            </g>
          ))}
          {/* Barras: real llena, proyectado clara con borde */}
          {grupos.map((i, g) =>
            series.map((s, k) => {
              const v = s.valores[i];
              if (v === null || v === 0) return null;
              const proy = esProyectado(i);
              const color = `var(--serie-${s.color + 1})`;
              // El borde se dibuja hacia adentro para que las dos barras midan lo mismo.
              const b = proy && anchoBarra > 3 ? 0.5 : 0;
              const x = centro(g) - anchoGrupo / 2 + k * (anchoBarra + gap);
              return (
                <path
                  key={`${s.clave}-${i}`}
                  d={barra(x + b, anchoBarra - 2 * b, y(0), y(v))}
                  fill={color}
                  fillOpacity={proy ? 0.3 : 1}
                  stroke={b ? color : "none"}
                  strokeWidth={1}
                />
              );
            }),
          )}
          <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(0)} y2={y(0)} className="stroke-foreground/30" strokeWidth={1} />
          {/* Eje X */}
          {etiquetasX.map((g) => (
            <text key={g} x={centro(g)} y={ALTO - 8} textAnchor="middle" className={`text-[11px] tabular-nums ${g === gHoy ? "fill-foreground font-medium" : "fill-muted-foreground"}`}>
              {g === gHoy ? "Hoy" : etiquetaPeriodo(dias[grupos[g]], paso)}
            </text>
          ))}
        </svg>

        {idx !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 max-w-64 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
            style={ancho < 480 ? (tooltipIzq ? { left: 0 } : { right: 0 }) : tooltipIzq ? { right: ancho - centro(idx) + banda / 2 + 6 } : { left: centro(idx) + banda / 2 + 6 }}
          >
            <p className="mb-1 text-muted-foreground">Saldo al {fechaLarga(dias[grupos[idx]])}{esProyectado(grupos[idx]) && " · proyectado"}</p>
            {filasTooltip.length === 0 && <p className="text-muted-foreground">Sin datos</p>}
            <ul className="grid grid-cols-1 gap-0.5">
              {filasTooltip.map(({ s, v }) => (
                <li key={s.clave} className="flex items-center gap-2">
                  <span className="inline-block size-2.5 shrink-0 rounded-[3px]" style={{ background: `var(--serie-${s.color + 1})` }} aria-hidden />
                  <span className={`font-semibold whitespace-nowrap tabular-nums ${v < 0 ? "text-red-700 dark:text-red-400" : "text-foreground"}`}>{fmt.format(v)}</span>
                  {series.length > 1 && <span className="truncate text-muted-foreground">{s.etiqueta}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <details className="group text-sm print:hidden" data-exportar>
        <summary className="flex w-fit list-none items-center gap-1 text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          Ver datos de cada día en tabla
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
                    <td className="px-2 py-1 whitespace-nowrap tabular-nums">{fechaLarga(d)}{esProyectado(i) && <span className="text-muted-foreground"> · proyectado</span>}</td>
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
