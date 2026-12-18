import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { puede } from "@/lib/auth/permissions";
import { arbolEstructura, cuentasMonedaPermitidas } from "@/lib/access";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { idParam } from "@/lib/zod-helpers";
import { SociedadForm } from "../sociedad-form";

export default async function SociedadPage({ params }: PageProps<"/sociedades/[id]">) {
  const user = await requirePermiso("estructura.ver");
  const id = idParam.safeParse((await params).id);
  if (!id.success) notFound();
  const esAdmin = puede(user, "estructura.gestionar");

  const permitidas = await cuentasMonedaPermitidas(user);
  const sociedad = (await arbolEstructura(permitidas)).find((s) => s.id === id.data);
  if (!sociedad) {
    // Existe pero sin acceso → sin permiso; no existe → 404.
    if (await db.sociedad.count({ where: { id: id.data } })) redirect("/sin-permiso");
    notFound();
  }

  return (
    <>
      <PageHeader
        titulo={sociedad.nombre}
        descripcion={
          <>
            <Link href="/sociedades" className="underline-offset-4 hover:underline">Sociedades</Link>
            {sociedad.cuit && ` · CUIT ${sociedad.cuit}`}
          </>
        }
      >
        {esAdmin && (
          <Link href={`/sociedades/${sociedad.id}/cuentas/nueva`} className={buttonVariants()}>
            <Plus /> Nueva cuenta bancaria
          </Link>
        )}
      </PageHeader>

      <section className="mb-10">
        <h2 className="mb-3 font-medium">Cuentas bancarias</h2>
        {sociedad.cuentasBancarias.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Sin cuentas bancarias.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Banco</TableHead>
                  <TableHead>Número</TableHead>
                  <TableHead>CBU / Alias</TableHead>
                  <TableHead>Moneda</TableHead>
                  <TableHead className="text-right">Saldo inicial</TableHead>
                  <TableHead>Desde</TableHead>
                  {esAdmin && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sociedad.cuentasBancarias.flatMap((c) =>
                  c.monedas.map((m, i) => (
                    <TableRow key={m.id} className={!c.activa || !m.activa ? "text-muted-foreground" : ""}>
                      {i === 0 && (
                        <>
                          <TableCell rowSpan={c.monedas.length} className="align-top font-medium">
                            {c.banco}
                            {!c.activa && <Badge variant="secondary" className="ml-2">Inactiva</Badge>}
                          </TableCell>
                          <TableCell rowSpan={c.monedas.length} className="align-top">{c.numero}</TableCell>
                          <TableCell rowSpan={c.monedas.length} className="align-top text-xs">
                            {c.cbu && <div className="font-mono">{c.cbu}</div>}
                            {c.alias && <div>{c.alias}</div>}
                          </TableCell>
                        </>
                      )}
                      <TableCell>
                        <span className="font-mono text-xs">{m.moneda}</span>
                        {!m.activa && <Badge variant="secondary" className="ml-2">Inactiva</Badge>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{fmtImporte(m.saldoInicial, m.moneda)}</TableCell>
                      <TableCell>{fmtFecha(m.fechaSaldoInicial)}</TableCell>
                      {esAdmin && i === 0 && (
                        <TableCell rowSpan={c.monedas.length} className="align-top text-right">
                          <Link href={`/sociedades/${sociedad.id}/cuentas/${c.id}`} className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="Editar cuenta">
                            <Pencil />
                          </Link>
                        </TableCell>
                      )}
                    </TableRow>
                  )),
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {esAdmin && (
        <section>
          <h2 className="mb-3 font-medium">Datos de la sociedad</h2>
          <SociedadForm sociedad={{ id: sociedad.id, nombre: sociedad.nombre, cuit: sociedad.cuit, activa: sociedad.activa }} />
        </section>
      )}
    </>
  );
}
