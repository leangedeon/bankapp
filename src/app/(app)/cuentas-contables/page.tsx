import Link from "next/link";
import { Buscador } from "@/components/buscador";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { puede } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { idParam } from "@/lib/zod-helpers";
import { CuentaContableForm } from "./cuenta-contable-form";

export default async function CuentasContablesPage({ searchParams }: PageProps<"/cuentas-contables">) {
  const user = await requirePermiso("cuentasContables.ver");
  const gestiona = puede(user, "cuentasContables.gestionar");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const editarId = idParam.safeParse(sp.editar);

  const [cuentas, editando] = await Promise.all([
    db.cuentaContable.findMany({
      where: q
        ? { OR: [{ codigo: { contains: q, mode: "insensitive" } }, { descripcion: { contains: q, mode: "insensitive" } }] }
        : undefined,
      orderBy: { codigo: "asc" },
    }),
    gestiona && editarId.success ? db.cuentaContable.findUnique({ where: { id: editarId.data } }) : null,
  ]);

  return (
    <>
      <PageHeader titulo="Cuentas contables" descripcion={`Código y descripción para clasificar ingresos y egresos.${gestiona ? "" : " Las crea y edita el administrador."}`} />
      <div className={gestiona ? "grid gap-8 lg:grid-cols-[1fr_320px]" : "max-w-4xl"}>
        <section className="min-w-0">
          <form className="mb-3 max-w-sm">
            <Buscador defaultValue={q} placeholder="Buscar por código o descripción…" />
          </form>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">Código</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {cuentas.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-6 text-center text-muted-foreground">
                      {q ? "Sin resultados." : "Todavía no hay cuentas contables."}
                    </TableCell>
                  </TableRow>
                )}
                {cuentas.map((c) => (
                  <TableRow key={c.id} className={c.activa ? "" : "text-muted-foreground"}>
                    <TableCell className="font-mono">{c.codigo}</TableCell>
                    <TableCell>
                      {c.descripcion}
                      {!c.activa && <Badge variant="secondary" className="ml-2">Inactiva</Badge>}
                    </TableCell>
                    <TableCell className="text-right">
                      {gestiona && <Link href={`/cuentas-contables?editar=${c.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="text-sm underline-offset-4 hover:underline">
                        Editar
                      </Link>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        {gestiona && <aside className="print:hidden lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-xl border p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">{editando ? `Editar ${editando.codigo}` : "Nueva cuenta contable"}</h2>
              {editando && (
                <Link href="/cuentas-contables" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                  Cancelar
                </Link>
              )}
            </div>
            <CuentaContableForm key={editando?.id ?? "nueva"} cuenta={editando ?? undefined} />
          </div>
        </aside>}
      </div>
    </>
  );
}
