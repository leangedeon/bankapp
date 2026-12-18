import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { ESTADO_COMPROMISO_LABEL, TIPO_COMPROMISO_LABEL } from "@/lib/compromisos/calendario";
import { whereCompromisoAcceso } from "@/lib/compromisos/service";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { cn } from "@/lib/utils";

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function CompromisosPage({ searchParams }: PageProps<"/compromisos">) {
  const user = await requirePermiso("movimientos.gestionar");
  const verTodos = str((await searchParams).todos) === "1";

  const compromisos = await db.compromiso.findMany({
    where: { ...(await whereCompromisoAcceso(user)), ...(verTodos ? {} : { estado: "ACTIVO" }) },
    orderBy: [{ estado: "asc" }, { descripcion: "asc" }],
    include: {
      cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: { select: { nombre: true } } } } } },
      cuotas: { select: { numero: true, fecha: true, importe: true, estado: true }, orderBy: { numero: "asc" } },
    },
  });

  return (
    <>
      <PageHeader titulo="Préstamos y leasing" descripcion="Compromisos en cuotas que se proyectan en el saldo de cada cuenta.">
        <Link href="/compromisos/nuevo" className={buttonVariants()}>
          <Plus /> Nuevo compromiso
        </Link>
      </PageHeader>

      <div className="mb-3 text-sm">
        {verTodos ? (
          <Link href="/compromisos" className="text-muted-foreground underline-offset-4 hover:underline">Ver solo activos</Link>
        ) : (
          <Link href="/compromisos?todos=1" className="text-muted-foreground underline-offset-4 hover:underline">Ver también finalizados y cancelados</Link>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Compromiso</TableHead>
              <TableHead className="hidden xl:table-cell">Avance</TableHead>
              <TableHead>Próxima cuota</TableHead>
              <TableHead className="text-right">Resta pagar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {compromisos.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  No hay compromisos {verTodos ? "cargados" : "activos"}.
                </TableCell>
              </TableRow>
            )}
            {compromisos.map((c) => {
              const moneda = c.cuentaMoneda.moneda;
              const cb = c.cuentaMoneda.cuentaBancaria;
              const pagadas = c.cuotas.filter((q) => q.estado === "PAGADA").length;
              const pendientes = c.cuotas.filter((q) => q.estado === "PROYECTADA");
              const proxima = pendientes[0];
              const resta = pendientes.reduce((s, q) => s + Number(q.importe), 0);
              const pct = Math.round((pagadas / c.cantidadCuotas) * 100);
              return (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/compromisos/${c.id}`} className="font-medium underline-offset-4 hover:underline">{c.descripcion}</Link>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {TIPO_COMPROMISO_LABEL[c.tipo]} · {c.tipoMovimiento === "EGRESO" ? "Egreso" : "Ingreso"} · {cb.sociedad.nombre} · {cb.banco} {cb.numero} {moneda}
                      {c.estado !== "ACTIVO" && <Badge variant="secondary">{ESTADO_COMPROMISO_LABEL[c.estado]}</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground xl:hidden">{pagadas}/{c.cantidadCuotas} pagadas</div>
                  </TableCell>
                  <TableCell className="hidden min-w-36 xl:table-cell">
                    <div className="text-sm tabular-nums">{pagadas}/{c.cantidadCuotas} pagadas</div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-muted">
                      <div className="h-1.5 rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {proxima ? (
                      <>
                        <div>N° {proxima.numero} · {fmtFecha(proxima.fecha)}</div>
                        <div className="text-xs text-muted-foreground tabular-nums">{fmtImporte(proxima.importe, moneda)}</div>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums", c.tipoMovimiento === "EGRESO" ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400")}>
                    {resta ? fmtImporte(resta, moneda) : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
