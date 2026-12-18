import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { ayudaPara } from "@/lib/ayuda";
import { BloqueAyuda } from "../bloques";

async function cargar(slug: string) {
  const categorias = ayudaPara(await requireUser());
  const todos = categorias.flatMap((c) => c.articulos.map((a) => ({ a, c })));
  const i = todos.findIndex((x) => x.a.slug === slug);
  return { todos, i };
}

export async function generateMetadata({ params }: PageProps<"/ayuda/[slug]">): Promise<Metadata> {
  const { todos, i } = await cargar((await params).slug);
  return { title: i < 0 ? "Ayuda" : `${todos[i].a.titulo} · Ayuda` };
}

export default async function ArticuloPage({ params }: PageProps<"/ayuda/[slug]">) {
  const { todos, i } = await cargar((await params).slug);
  // Igual respuesta si no existe o si es de un módulo al que el usuario no accede.
  if (i < 0) notFound();
  const { a, c } = todos[i];
  const anterior = todos[i - 1]?.a;
  const siguiente = todos[i + 1]?.a;
  const visibles = new Set(todos.flatMap((x) => [x.a.slug, ...x.a.secciones.map((s) => `${x.a.slug}#${s.id}`)]));
  const relacionados = (a.ver ?? []).flatMap((s) => todos.find((x) => x.a.slug === s)?.a ?? []);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Ubicación" className="text-sm text-muted-foreground">
          <Link href="/ayuda" className="underline-offset-4 hover:underline">Ayuda</Link> › {c.titulo}
        </nav>
        <form role="search" action="/ayuda" className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            name="q"
            type="search"
            aria-label="Buscar en la ayuda"
            placeholder="Buscar en la ayuda…"
            autoComplete="off"
            className="h-8 w-full rounded-lg border border-input bg-transparent pr-2.5 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </form>
      </div>
      <PageHeader titulo={a.titulo} descripcion={a.resumen}>
        {a.pantalla && (
          <Link href={a.pantalla.href} className={buttonVariants({ variant: "outline" })}>
            <ExternalLink /> Ir a {a.pantalla.nombre}
          </Link>
        )}
      </PageHeader>

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,48rem)_16rem]">
        {a.secciones.length > 1 && (
          <nav aria-label="En esta página" className="rounded-xl border p-4 text-sm xl:sticky xl:top-6 xl:order-2">
            <p className="mb-2 font-medium">En esta página</p>
            <ul className="grid gap-1.5">
              {a.secciones.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{s.titulo}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <article className="grid min-w-0 gap-10 leading-relaxed xl:order-1">
          {a.secciones.map((s) => (
            <section key={s.id} id={s.id} className="grid min-w-0 scroll-mt-20 gap-4 *:min-w-0 md:scroll-mt-6">
              <h2 className="text-lg font-semibold">{s.titulo}</h2>
              {s.bloques.map((b, j) => <BloqueAyuda key={j} b={b} visibles={visibles} />)}
            </section>
          ))}

          {relacionados.length > 0 && (
            <section className="grid gap-2 rounded-xl border p-4">
              <h2 className="text-sm font-medium">También te puede servir</h2>
              <ul className="grid gap-1 text-sm">
                {relacionados.map((r) => (
                  <li key={r.slug}><Link href={`/ayuda/${r.slug}`} className="underline underline-offset-4">{r.titulo}</Link></li>
                ))}
              </ul>
            </section>
          )}

          <nav aria-label="Otros temas" className="flex flex-wrap justify-between gap-3 border-t pt-4 text-sm">
            {anterior ? (
              <Link href={`/ayuda/${anterior.slug}`} className="flex items-center gap-2 underline-offset-4 hover:underline">
                <ArrowLeft className="size-4" aria-hidden /> {anterior.titulo}
              </Link>
            ) : <span />}
            {siguiente && (
              <Link href={`/ayuda/${siguiente.slug}`} className="flex items-center gap-2 underline-offset-4 hover:underline">
                {siguiente.titulo} <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
          </nav>
        </article>
      </div>
    </>
  );
}
