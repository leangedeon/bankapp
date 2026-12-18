import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Selector } from "@/components/selector";
import { EstadoBadge, Importe } from "@/components/movimientos";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { cuentasMonedaPermitidas, opcionesCuentas } from "@/lib/access";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { hoyISO, nombreDia } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import { cn } from "@/lib/utils";
import { Prisma } from "@/generated/prisma/client";
import { esISO, FechaFiltro, FiltrosForm, SelectFiltro, str } from "../filtros";

type Fila = { cuentaContableId: number; moneda: "ARS" | "USD"; ingresos: string; egresos: string; cantidad: number };

const D = (v: string | number | null | undefined) => new Prisma.Decimal(v ?? 0);

function Monto({ v, moneda, className }: { v: Prisma.Decimal; moneda: "ARS" | "USD"; className?: string }) {
  if (v.isZero()) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("whitespace-nowrap tabular-nums", v.isNegative() && "text-red-700 dark:text-red-400", className)}>{fmtImporte(v, moneda)}</span>;
}

export default async function CuentaContablePage({ searchParams }: PageProps<"/consultas/cuenta-contable">) {
  const user = await requirePermiso("movimientos.gestionar");
  const sp = await searchParams;
  const hoy = hoyISO();
  const desde = esISO(str(sp.desde)) ? str(sp.desde) : `${hoy.slice(0, 8)}01`;
  const hasta = esISO(str(sp.hasta)) ? str(sp.hasta) : hoy;
  const cc = Number(str(sp.cc)) || undefined;
  const sociedad = Number(str(sp.sociedad)) || undefined;
  const incluirPendientes = str(sp.estado) === "todos";

  const acceso = await whereAcceso(user);
  const where: Prisma.MovimientoWhereInput = {
    ...acceso,
    fecha: { gte: new Date(`${desde}T00:00:00Z`), lte: new Date(`${hasta}T00:00:00Z`) },
    estadoControl: incluirPendientes ? { not: "RECHAZADO" } : "APROBADO",
    OR: [{ chequeEstado: null }, { chequeEstado: { not: "RECHAZADO" } }],
    ...(sociedad ? { cuentaMoneda: { cuentaBancaria: { sociedadId: sociedad } } } : {}),
  };
  const permitidas = await cuentasMonedaPermitidas(user);

  const [contables, opciones, filas, movimientos] = await Promise.all([
    db.cuentaContable.findMany({ orderBy: { codigo: "asc" } }),
    opcionesCuentas(user),
    db.$queryRaw<Fila[]>`
      SELECT m.cuenta_contable_id AS "cuentaContableId", cm.moneda::text AS moneda,
             COALESCE(SUM(m.importe) FILTER (WHERE m.tipo = 'INGRESO'), 0)::text AS ingresos,
             COALESCE(SUM(m.importe) FILTER (WHERE m.tipo = 'EGRESO'), 0)::text AS egresos,
             COUNT(*)::int AS cantidad
      FROM movimientos m
      JOIN cuentas_moneda cm ON cm.id = m.cuenta_moneda_id
      JOIN cuentas_bancarias cb ON cb.id = cm.cuenta_bancaria_id
      WHERE m.fecha BETWEEN ${desde}::date AND ${hasta}::date
        AND ${incluirPendientes ? Prisma.sql`m.estado_control <> 'RECHAZADO'` : Prisma.sql`m.estado_control = 'APROBADO'`}
        AND m.cheque_estado IS DISTINCT FROM 'RECHAZADO'
        ${permitidas ? Prisma.sql`AND m.cuenta_moneda_id = ANY(${permitidas}::int[])` : Prisma.empty}
        ${sociedad ? Prisma.sql`AND cb.sociedad_id = ${sociedad}` : Prisma.empty}
        ${cc ? Prisma.sql`AND m.cuenta_contable_id = ${cc}` : Prisma.empty}
      GROUP BY 1, 2`,
    cc
      ? db.movimiento.findMany({
          where: { ...where, cuentaContableId: cc },
          orderBy: [{ fecha: "asc" }, { id: "asc" }],
          include: { cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: { select: { nombre: true } } } } } } },
        })
      : Promise.resolve([]),
  ]);

  const ccPorId = new Map(contables.map((c) => [c.id, c]));
  const sociedades = [...new Map(opciones.map((o) => [o.sociedadId, { id: o.sociedadId, label: o.sociedad }])).values()];
  const filasOrdenadas = filas
    .map((f) => ({ ...f, cc: ccPorId.get(f.cuentaContableId)!, ing: D(f.ingresos), egr: D(f.egresos) }))
    .sort((a, b) => a.cc.codigo.localeCompare(b.cc.codigo, undefined, { numeric: true }) || a.moneda.localeCompare(b.moneda));
  const totales = (["ARS", "USD"] as const).map((m) => {
    const fs = filasOrdenadas.filter((f) => f.moneda === m);
    const ing = fs.reduce((s, f) => s.plus(f.ing), D(0));
    const egr = fs.reduce((s, f) => s.plus(f.egr), D(0));
    return { moneda: m, ing, egr, neto: ing.minus(egr), hay: fs.length > 0 };
  });
  const qs = (extra: Record<string, string>) => {
    const u = new URLSearchParams({ desde, hasta, ...(sociedad ? { sociedad: String(sociedad) } : {}), ...(incluirPendientes ? { estado: "todos" } : {}), ...extra });
    return `/consultas/cuenta-contable?${u}`;
  };
  const seleccionada = cc ? ccPorId.get(cc) : undefined;

  return (
    <>
      <PageHeader
        titulo="Consulta por cuenta contable"
        descripcion="Suma de ingresos y egresos por cuenta contable entre dos fechas (por fecha del movimiento). Pesos y dólares por separado."
      />

      <FiltrosForm limpiar="/consultas/cuenta-contable">
        <SelectFiltro
          name="cc"
          label="Cuenta contable"
          value={cc ? String(cc) : ""}
          todos="Todas (resumen)"
          opciones={contables.map((c) => ({ id: c.id, label: `${c.codigo} · ${c.descripcion}` }))}
          className="min-w-64"
        />
        <FechaFiltro name="desde" label="Desde" value={desde} />
        <FechaFiltro name="hasta" label="Hasta" value={hasta} />
        <SelectFiltro name="sociedad" label="Sociedad" value={sociedad ? String(sociedad) : ""} todos="Todas" opciones={sociedades} />
        <div className="grid gap-1.5">
          <Label htmlFor="estado">Movimientos</Label>
          <Selector
            id="estado" name="estado" defaultValue={incluirPendientes ? "todos" : ""}
            vacio="Solo aprobados"
            opciones={[{ id: "todos", label: "Aprobados + pendientes" }]}
          />
        </div>
      </FiltrosForm>

      <div className="mb-6 flex flex-wrap gap-3">
        {totales.filter((t) => t.hay).map((t) => (
          <div key={t.moneda} className="rounded-xl border px-5 py-3">
            <p className="text-xs text-muted-foreground">
              {seleccionada ? `${seleccionada.codigo} · ${seleccionada.descripcion}` : "Total"} · {t.moneda} · {fmtFecha(new Date(`${desde}T00:00:00Z`))} al {fmtFecha(new Date(`${hasta}T00:00:00Z`))}
            </p>
            <p className="mt-1 text-sm">
              <span className="text-emerald-700 dark:text-emerald-400">Ingresos {fmtImporte(t.ing, t.moneda)}</span>
              <span className="mx-2 text-muted-foreground">·</span>
              <span className="text-red-700 dark:text-red-400">Egresos {fmtImporte(t.egr, t.moneda)}</span>
            </p>
            <p className="mt-1 text-xl font-semibold"><Monto v={t.neto} moneda={t.moneda} /></p>
          </div>
        ))}
        {!totales.some((t) => t.hay) && (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay movimientos en ese período.</p>
        )}
      </div>

      {!cc && filasOrdenadas.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cuenta contable</TableHead>
                <TableHead>Moneda</TableHead>
                <TableHead className="text-right">Mov.</TableHead>
                <TableHead className="text-right">Ingresos</TableHead>
                <TableHead className="text-right">Egresos</TableHead>
                <TableHead className="text-right">Neto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filasOrdenadas.map((f) => (
                <TableRow key={`${f.cuentaContableId}-${f.moneda}`}>
                  <TableCell>
                    <Link href={qs({ cc: String(f.cuentaContableId) })} className="underline-offset-4 hover:underline">
                      <span className="font-mono">{f.cc.codigo}</span> · {f.cc.descripcion}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{f.moneda}</TableCell>
                  <TableCell className="text-right tabular-nums">{f.cantidad}</TableCell>
                  <TableCell className="text-right"><Monto v={f.ing} moneda={f.moneda} /></TableCell>
                  <TableCell className="text-right"><Monto v={f.egr.neg()} moneda={f.moneda} /></TableCell>
                  <TableCell className="text-right"><Monto v={f.ing.minus(f.egr)} moneda={f.moneda} className="font-medium" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {cc && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Cuenta</TableHead>
                <TableHead>Detalle</TableHead>
                <TableHead className="text-right">Importe</TableHead>
                {incluirPendientes && <TableHead>Estado</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {movimientos.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">Sin movimientos.</TableCell>
                </TableRow>
              )}
              {movimientos.map((m) => {
                const cb = m.cuentaMoneda.cuentaBancaria;
                return (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap">
                      {fmtFecha(m.fecha)} <span className="text-xs text-muted-foreground">{nombreDia(m.fecha).slice(0, 3)}</span>
                    </TableCell>
                    <TableCell className="text-xs">{cb.sociedad.nombre} · {cb.banco} {cb.numero}</TableCell>
                    <TableCell>
                      <Link href={`/movimientos/${m.id}`} className="underline-offset-4 hover:underline">{m.detalle}</Link>
                    </TableCell>
                    <TableCell className="text-right"><Importe tipo={m.tipo} importe={m.importe} moneda={m.cuentaMoneda.moneda} /></TableCell>
                    {incluirPendientes && <TableCell><EstadoBadge estado={m.estadoControl} /></TableCell>}
                  </TableRow>
                );
              })}
            </TableBody>
            {movimientos.length > 0 && (
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={3}>
                    <Link href={qs({})} className="text-sm font-normal underline-offset-4 hover:underline">← Volver al resumen de todas las cuentas</Link>
                  </TableCell>
                  <TableCell className="text-right text-xs font-normal text-muted-foreground" colSpan={incluirPendientes ? 2 : 1}>
                    {movimientos.length} movimiento(s)
                  </TableCell>
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      )}
    </>
  );
}
