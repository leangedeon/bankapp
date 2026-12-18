import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeftRight,
  Building,
  CalendarClock,
  ChartLine,
  ChevronRight,
  CircleHelp,
  FileCheck,
  ListChecks,
  Receipt,
  Rocket,
  type LucideIcon,
} from "lucide-react";
import { Buscador } from "@/components/buscador";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/guards";
import { ayudaPara, buscarAyuda, resaltar } from "@/lib/ayuda";

export const metadata: Metadata = { title: "Ayuda" };

const ICONOS: Record<string, LucideIcon> = {
  rocket: Rocket,
  "arrow-left-right": ArrowLeftRight,
  "list-checks": ListChecks,
  receipt: Receipt,
  "calendar-clock": CalendarClock,
  "file-check": FileCheck,
  "chart-line": ChartLine,
  building: Building,
  help: CircleHelp,
};

function Resaltado({ texto, raices }: { texto: string; raices: string[] }) {
  return resaltar(texto, raices).map((t, i) =>
    t.marcado ? <mark key={i} className="rounded-sm bg-amber-200/70 text-inherit dark:bg-amber-500/30">{t.texto}</mark> : t.texto,
  );
}

export default async function AyudaPage({ searchParams }: PageProps<"/ayuda">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const categorias = ayudaPara(user);
  const busqueda = q ? buscarAyuda(user, q) : null;

  return (
    <div className="max-w-5xl">
      <PageHeader titulo="Ayuda" descripcion="Guías paso a paso, con imágenes, de todo lo que podés hacer en el sistema." />

      <form role="search" action="/ayuda" className="mb-8 max-w-2xl">
        <label htmlFor="q" className="mb-1.5 block text-sm font-medium">¿Qué necesitás hacer?</label>
        <Buscador id="q" defaultValue={q} placeholder="Escribí con tus palabras. Ej.: cambiar contraseña" />
      </form>

      {busqueda ? (
        <section aria-live="polite">
          <h2 className="mb-1 text-lg font-medium">
            {busqueda.resultados.length === 0
              ? `No encontramos nada sobre “${q}”`
              : `${busqueda.resultados.length} ${busqueda.resultados.length === 1 ? "tema" : "temas"} sobre “${q}”`}
          </h2>
          {busqueda.corregida && busqueda.resultados.length > 0 && (
            <p className="text-sm text-muted-foreground">Mostrando resultados para “{busqueda.corregida}”.</p>
          )}
          {busqueda.resultados.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Probá con una sola palabra o con otra parecida, o{" "}
              <Link href="/ayuda" className="text-foreground underline underline-offset-4">mirá todos los temas</Link>.
            </p>
          ) : (
            <ul className="mt-4 divide-y overflow-hidden rounded-xl border">
              {busqueda.resultados.map((r) => (
                <li key={r.articulo.slug}>
                  <Link
                    href={`/ayuda/${r.articulo.slug}${r.seccion ? `#${r.seccion.id}` : ""}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium"><Resaltado texto={r.articulo.titulo} raices={busqueda.raices} /></span>
                      <span className="block text-xs text-muted-foreground">{r.categoria}{r.seccion && ` › ${r.seccion.titulo}`}</span>
                      <span className="mt-1 block text-sm text-muted-foreground"><Resaltado texto={r.extracto} raices={busqueda.raices} /></span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {categorias.map((c) => {
            const Icono = ICONOS[c.icono] ?? CircleHelp;
            return (
              <section key={c.id} className="rounded-xl border p-5">
                <h2 className="flex items-center gap-2 font-medium"><Icono className="size-4 shrink-0" aria-hidden /> {c.titulo}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{c.descripcion}</p>
                <ul className="mt-3 grid gap-0.5">
                  {c.articulos.map((a) => (
                    <li key={a.slug}>
                      <Link href={`/ayuda/${a.slug}`} className="-mx-2 flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent/60">
                        {a.titulo}
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
