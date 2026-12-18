import Image from "next/image";
import Link from "next/link";
import { Info, Lightbulb, TriangleAlert } from "lucide-react";
import tamaños from "@/../content/ayuda/imagenes.json";
import type { Bloque, Imagen } from "@/lib/ayuda/tipos";
import { cn } from "@/lib/utils";

const TAMAÑOS = tamaños as Record<string, { w: number; h: number }>;

/** Texto con **negrita**, `texto de pantalla` y [links](slug) a otros artículos visibles. */
function Texto({ x, visibles }: { x: string; visibles: Set<string> }) {
  return x.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((s, i) => {
    if (s.startsWith("**")) return <strong key={i} className="font-semibold">{s.slice(2, -2)}</strong>;
    if (s.startsWith("`")) return <span key={i} className="rounded border bg-muted px-1.5 py-0.5 text-[0.9em] font-medium">{s.slice(1, -1)}</span>;
    const l = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(s);
    if (!l) return s;
    // Si el usuario no tiene acceso a ese artículo, queda como texto común.
    if (!visibles.has(l[2]) && !visibles.has(l[2].split("#")[0])) return l[1];
    const destino = visibles.has(l[2]) ? l[2] : l[2].split("#")[0];
    return <Link key={i} href={`/ayuda/${destino}`} className="font-medium text-blue-700 underline underline-offset-4 dark:text-blue-400">{l[1]}</Link>;
  });
}

function Numero({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white", className)}>{n}</span>
  );
}

function Captura({ img, visibles }: { img: Imagen; visibles: Set<string> }) {
  const t = TAMAÑOS[img.id];
  const src = `/ayuda/img/${img.id}.webp`;
  return (
    <figure className="grid gap-3">
      {t && (
        <a href={src} target="_blank" rel="noopener" aria-label={`${img.alt}. Ver la imagen más grande`} className="cursor-zoom-in justify-self-start">
          <Image
            src={src}
            alt={img.alt}
            width={t.w}
            height={t.h}
            unoptimized
            style={{ width: t.w }}
            className="h-auto max-w-full rounded-lg border shadow-sm"
          />
        </a>
      )}
      <figcaption className="text-xs text-muted-foreground">{img.alt}. Tocá la imagen para verla más grande.</figcaption>
      {img.marcas && (
        <ol className="grid gap-2 text-sm">
          {img.marcas.map((m, i) => (
            <li key={i} className="flex gap-2.5">
              <Numero n={i + 1} className="bg-red-600" />
              <span className="pt-0.5"><Texto x={m} visibles={visibles} /></span>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}

const NOTAS = {
  dato: { titulo: "Para saber", Icono: Info, cls: "border-blue-500/40 bg-blue-500/5", icono: "text-blue-700 dark:text-blue-400" },
  ojo: { titulo: "Atención", Icono: TriangleAlert, cls: "border-amber-500/50 bg-amber-500/10", icono: "text-amber-700 dark:text-amber-400" },
  consejo: { titulo: "Consejo", Icono: Lightbulb, cls: "border-emerald-500/40 bg-emerald-500/5", icono: "text-emerald-700 dark:text-emerald-400" },
};

export function BloqueAyuda({ b, visibles }: { b: Bloque; visibles: Set<string> }) {
  switch (b.t) {
    case "p":
      return <p><Texto x={b.x} visibles={visibles} /></p>;
    case "lista":
      return (
        <ul className="grid list-disc gap-2 pl-5">
          {b.items.map((x, i) => <li key={i}><Texto x={x} visibles={visibles} /></li>)}
        </ul>
      );
    case "pasos":
      return (
        <ol className="grid gap-4">
          {b.items.map((it, i) => (
            <li key={i} className="flex gap-3">
              <Numero n={i + 1} className="bg-primary text-primary-foreground" />
              <div className="grid min-w-0 flex-1 gap-3 pt-0.5">
                <p><Texto x={typeof it === "string" ? it : it.x} visibles={visibles} /></p>
                {typeof it !== "string" && <Captura img={it.img} visibles={visibles} />}
              </div>
            </li>
          ))}
        </ol>
      );
    case "nota": {
      const { titulo, Icono, cls, icono } = NOTAS[b.tono];
      return (
        <div className={cn("flex gap-3 rounded-lg border p-3.5 text-sm", cls)}>
          <Icono className={cn("mt-0.5 size-4 shrink-0", icono)} aria-hidden />
          <p><strong className="font-semibold">{titulo}: </strong><Texto x={b.x} visibles={visibles} /></p>
        </div>
      );
    }
    case "tabla":
      return (
        <div className="overflow-x-auto rounded-lg border" tabIndex={0} role="group" aria-label={b.cab.join(", ")}>
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left">
              <tr>{b.cab.map((c, i) => <th key={i} className="px-3 py-2 font-medium">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {b.filas.map((f, i) => (
                <tr key={i}>
                  {f.map((c, j) => <td key={j} className={cn("px-3 py-2 align-top", j === 0 && "font-medium")}><Texto x={c} visibles={visibles} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "img":
      return <Captura img={b.img} visibles={visibles} />;
  }
}
