import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { arbolEstructura, cuentasMonedaPermitidas } from "@/lib/access";
import { db } from "@/lib/db";
import { whereExtractoAcceso } from "@/lib/extractos/service";
import { fmtFecha, fmtFechaHora } from "@/lib/format";
import { ImportarForm } from "./importar-form";

export default async function ConciliacionPage() {
  const user = await requirePermiso("movimientos.gestionar");
  const [arbol, extractos] = await Promise.all([
    arbolEstructura(await cuentasMonedaPermitidas(user), true),
    db.extracto.findMany({
      where: await whereExtractoAcceso(user),
      orderBy: [{ desde: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true,
        banco: true,
        desde: true,
        hasta: true,
        estado: true,
        validacionOk: true,
        archivoNombre: true,
        creadoEn: true,
        cuentaMoneda: { select: { moneda: true, cuentaBancaria: { select: { banco: true, numero: true, sociedad: { select: { nombre: true } } } } } },
        _count: { select: { lineas: true } },
        lineas: { select: { movimientoId: true, ignorada: true } },
      },
    }),
  ]);
  const cuentas = arbol.flatMap((s) => s.cuentasBancarias.map((c) => ({ id: c.id, label: `${s.nombre} · ${c.banco} ${c.numero}` })));

  return (
    <>
      <PageHeader titulo="Conciliación bancaria" descripcion="Importá el extracto del banco y cruzalo contra el maestro de movimientos." />
      <div className="mb-8 max-w-3xl">
        <ImportarForm cuentas={cuentas} />
      </div>

      <h2 className="mb-3 font-medium">Extractos importados</h2>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cuenta</TableHead>
              <TableHead>Período</TableHead>
              <TableHead>Saldos</TableHead>
              <TableHead>Conciliación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {extractos.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Todavía no se importó ningún extracto.</TableCell>
              </TableRow>
            )}
            {extractos.map((e) => {
              const cb = e.cuentaMoneda.cuentaBancaria;
              const resueltas = e.lineas.filter((l) => l.movimientoId || l.ignorada).length;
              const pct = e._count.lineas ? Math.round((resueltas / e._count.lineas) * 100) : 0;
              return (
                <TableRow key={e.id}>
                  <TableCell>
                    <Link href={`/conciliacion/${e.id}`} className="font-medium underline-offset-4 hover:underline">
                      {cb.sociedad.nombre} · {cb.banco} {cb.numero} {e.cuentaMoneda.moneda}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      #{e.id} · {e.archivoNombre} · importado {fmtFechaHora(e.creadoEn)}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{fmtFecha(e.desde)} al {fmtFecha(e.hasta)}</TableCell>
                  <TableCell>
                    {e.validacionOk ? (
                      <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">Cierran</Badge>
                    ) : (
                      <Badge variant="secondary" className="bg-red-500/15 text-red-800 dark:text-red-300">No cierran</Badge>
                    )}
                  </TableCell>
                  <TableCell className="min-w-40">
                    {e.estado === "REVISION" ? (
                      <Badge variant="secondary" className="bg-amber-500/15 text-amber-800 dark:text-amber-300">En revisión</Badge>
                    ) : (
                      <>
                        <div className="text-sm tabular-nums">{resueltas}/{e._count.lineas} líneas</div>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-muted">
                          <div className="h-1.5 rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                        </div>
                      </>
                    )}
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
