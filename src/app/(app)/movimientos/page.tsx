import Link from "next/link";
import { CheckField } from "@/components/form";
import { FiltrosAuto } from "@/components/filtros-form";
import { Buscador } from "@/components/buscador";
import { Plus } from "lucide-react";
import { FechaInput } from "@/components/fecha-input";
import { PageHeader } from "@/components/page-header";
import { Selector } from "@/components/selector";
import { EstadoBadge, Importe } from "@/components/movimientos";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip } from "@/components/ui/tooltip";
import { requirePermiso } from "@/lib/auth/guards";
import { opcionesCuentas } from "@/lib/access";
import { claveCliente } from "@/lib/clientes-clave";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { MEDIO_LABEL, MEDIOS_SIN_COMPROBANTE, nombreDia, textoCliente } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import type { Prisma } from "@/generated/prisma/client";

const POR_PAGINA = 50;
const MAX_EXPORTAR = 20_000;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const iso = /^\d{4}-\d{2}-\d{2}$/;

export default async function MovimientosPage({ searchParams }: PageProps<"/movimientos">) {
  const user = await requirePermiso("movimientos.gestionar");
  const sp = await searchParams;
  const f = {
    cuenta: str(sp.cuenta),
    tipo: str(sp.tipo),
    estado: str(sp.estado),
    medio: str(sp.medio),
    contable: str(sp.contable),
    desde: str(sp.desde),
    hasta: str(sp.hasta),
    sinRecibo: str(sp.sinRecibo) === "on" ? "on" : "",
    q: str(sp.q).trim(),
  };
  const exportar = str(sp.exportar) === "1"; // PDF y Excel: todas las filas del filtro
  const pagina = Math.max(1, Number(str(sp.pagina)) || 1);

  const where: Prisma.MovimientoWhereInput = {
    AND: [
      await whereAcceso(user),
      f.cuenta ? { cuentaMonedaId: Number(f.cuenta) || -1 } : {},
      f.tipo === "INGRESO" || f.tipo === "EGRESO" ? { tipo: f.tipo } : {},
      f.estado === "PENDIENTE" || f.estado === "APROBADO" || f.estado === "RECHAZADO" ? { estadoControl: f.estado } : {},
      f.medio in MEDIO_LABEL ? { medioPago: f.medio as keyof typeof MEDIO_LABEL } : {},
      f.sinRecibo ? { tipo: "INGRESO", numeroRecibo: null, medioPago: { notIn: MEDIOS_SIN_COMPROBANTE }, estadoControl: { not: "RECHAZADO" } } : {},
      f.contable ? { cuentaContableId: Number(f.contable) || -1 } : {},
      iso.test(f.desde) ? { fecha: { gte: new Date(`${f.desde}T00:00:00Z`) } } : {},
      iso.test(f.hasta) ? { fecha: { lte: new Date(`${f.hasta}T00:00:00Z`) } } : {},
      f.q
        ? {
            OR: [
              { detalle: { contains: f.q, mode: "insensitive" } },
              { detalleOriginal: { contains: f.q, mode: "insensitive" } },
              { numeroCheque: { contains: f.q } },
              { numeroRecibo: { contains: f.q } },
              { cliente: { nombre: { contains: f.q, mode: "insensitive" } } },
              { cliente: { clave: { contains: claveCliente(f.q) || f.q } } },
              { numeroOrdenPago: { contains: f.q } },
              { observaciones: { contains: f.q, mode: "insensitive" } },
              ...(/^\d{1,9}$/.test(f.q) ? [{ codigoCliente: Number(f.q) }, { id: Number(f.q) }] : []),
            ],
          }
        : {},
    ],
  };

  const [cuentas, contables, movimientos, total, totales] = await Promise.all([
    opcionesCuentas(user),
    db.cuentaContable.findMany({ orderBy: { codigo: "asc" }, select: { id: true, codigo: true, descripcion: true } }),
    db.movimiento.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      skip: exportar ? 0 : (pagina - 1) * POR_PAGINA,
      take: exportar ? MAX_EXPORTAR : POR_PAGINA,
      include: {
        cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: { select: { nombre: true } } } } } },
        cuentaContable: { select: { codigo: true, descripcion: true } },
        cliente: { select: { nombre: true } },
      },
    }),
    db.movimiento.count({ where }),
    // Totales del filtro (sin rechazados), separados por moneda.
    db.movimiento.groupBy({
      by: ["tipo", "cuentaMonedaId"],
      where: { AND: [where, { estadoControl: { not: "RECHAZADO" } }] },
      _sum: { importe: true },
    }),
  ]);

  const monedaDe = new Map(cuentas.map((c) => [c.id, c.moneda]));
  const resumen = { ARS: { ing: 0, egr: 0 }, USD: { ing: 0, egr: 0 } };
  for (const t of totales) {
    const m = monedaDe.get(t.cuentaMonedaId);
    if (!m) continue;
    resumen[m][t.tipo === "INGRESO" ? "ing" : "egr"] += Number(t._sum.importe ?? 0);
  }
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const qs = (p: number) => {
    const u = new URLSearchParams({ ...f, pagina: String(p) });
    for (const [k, v] of [...u.entries()]) if (!v) u.delete(k);
    return `/movimientos?${u}`;
  };

  return (
    <>
      <PageHeader titulo="Movimientos" descripcion="Maestro de movimientos y movimientos pendientes de control.">
        <Link href="/movimientos/nuevo" className={buttonVariants()}>
          <Plus /> Nuevo movimiento
        </Link>
      </PageHeader>

      <FiltrosAuto className="mb-4 grid grid-cols-[minmax(0,1fr)] gap-3 *:min-w-0 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8 2xl:items-end">
        <div className="grid gap-1.5 lg:col-span-2">
          <Label htmlFor="cuenta">Cuenta</Label>
          <Selector id="cuenta" name="cuenta" defaultValue={f.cuenta} vacio="Todas" opciones={cuentas} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="tipo">Tipo</Label>
          <Selector
            id="tipo" name="tipo" defaultValue={f.tipo}
            vacio="Todos"
            opciones={[{ id: "INGRESO", label: "Ingresos" }, { id: "EGRESO", label: "Egresos" }]}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="estado">Estado</Label>
          <Selector
            id="estado" name="estado" defaultValue={f.estado}
            vacio="Todos"
            opciones={[{ id: "APROBADO", label: "Aprobados (maestro)" }, { id: "PENDIENTE", label: "Pendientes" }, { id: "RECHAZADO", label: "Rechazados" }]}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="medio">Medio</Label>
          <Selector
            id="medio" name="medio" defaultValue={f.medio}
            vacio="Todos"
            opciones={Object.entries(MEDIO_LABEL).map(([id, label]) => ({ id, label }))}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="contable">Cuenta contable</Label>
          <Selector
            id="contable" name="contable" defaultValue={f.contable}
            vacio="Todas"
            opciones={contables.map((c) => ({ id: c.id, label: `${c.codigo} · ${c.descripcion}` }))}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="desde">Desde</Label>
          <FechaInput id="desde" name="desde" defaultValue={f.desde} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="hasta">Hasta</Label>
          <FechaInput id="hasta" name="hasta" defaultValue={f.hasta} />
        </div>
        <div className="grid gap-1.5 sm:col-span-2 2xl:col-span-5">
          <Label htmlFor="q">Buscar</Label>
          <Buscador id="q" defaultValue={f.q} placeholder="Detalle, N° de cheque, recibo, orden de pago, cliente…" />
        </div>
        <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 sm:col-span-2 2xl:col-span-3">
          <CheckField key={f.sinRecibo} label="Ingresos sin N° de recibo" name="sinRecibo" defaultChecked={!!f.sinRecibo} />
          <Link href="/movimientos" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Limpiar filtros</Link>
        </div>
      </FiltrosAuto>

      <div className="mb-4 flex flex-wrap gap-3">
        {(["ARS", "USD"] as const)
          .filter((m) => resumen[m].ing || resumen[m].egr)
          .map((m) => (
            <div key={m} className="rounded-lg border px-4 py-2 text-sm">
              <span className="mr-3 font-mono text-xs text-muted-foreground">{m}</span>
              <span className="text-emerald-700 dark:text-emerald-400">+{fmtImporte(resumen[m].ing)}</span>
              <span className="mx-2 text-muted-foreground">/</span>
              <span className="text-red-700 dark:text-red-400">−{fmtImporte(resumen[m].egr)}</span>
              <span className="mx-2 text-muted-foreground">=</span>
              <span className="font-medium tabular-nums">{fmtImporte(resumen[m].ing - resumen[m].egr, m)}</span>
            </div>
          ))}
        {total > 0 && <p className="self-center text-xs text-muted-foreground">Totales del filtro, sin rechazados.</p>}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="hidden xl:table-cell">Cuenta</TableHead>
              <TableHead>Detalle</TableHead>
              <TableHead className="hidden 2xl:table-cell">Medio</TableHead>
              <TableHead className="hidden 2xl:table-cell">Cta. contable</TableHead>
              <TableHead className="text-right">Importe</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movimientos.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  No hay movimientos{Object.values(f).some(Boolean) ? " para este filtro" : " cargados"}.
                </TableCell>
              </TableRow>
            )}
            {movimientos.map((m) => {
              const cb = m.cuentaMoneda.cuentaBancaria;
              return (
                <TableRow key={m.id} className={m.estadoControl === "RECHAZADO" ? "opacity-60" : ""}>
                  <TableCell className="text-xs text-muted-foreground">
                    <Link href={`/movimientos/${m.id}`} className="underline-offset-4 hover:underline">{m.id}</Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div>{fmtFecha(m.fecha)}</div>
                    <div className="text-xs text-muted-foreground">{nombreDia(m.fecha)}</div>
                  </TableCell>
                  <TableCell className="hidden text-xs xl:table-cell">
                    <div className="font-medium">{cb.sociedad.nombre}</div>
                    <div className="text-muted-foreground">{cb.banco} {cb.numero}</div>
                  </TableCell>
                  <TableCell className="max-w-72">
                    <Link href={`/movimientos/${m.id}`} className="line-clamp-2 underline-offset-4 hover:underline">{m.detalle}</Link>
                    <div className="text-xs text-muted-foreground xl:hidden">{cb.sociedad.nombre} · {cb.banco} {cb.numero}</div>
                    <div className="text-xs text-muted-foreground">
                      {m.tipo === "INGRESO"
                        ? [textoCliente(m), m.numeroRecibo && `Recibo ${m.numeroRecibo}`].filter(Boolean).join(" · ")
                        : m.numeroOrdenPago && `OP ${m.numeroOrdenPago}`}
                    </div>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-xs 2xl:table-cell">
                    {MEDIO_LABEL[m.medioPago]}
                    {m.medioPago === "CHEQUE" && (
                      <div className="text-muted-foreground">
                        N° {m.numeroCheque} · pago {fmtFecha(m.fechaPagoEfectiva)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden max-w-44 text-xs 2xl:table-cell">
                    <Tooltip texto={`${m.cuentaContable.codigo} · ${m.cuentaContable.descripcion}`} className="line-clamp-2">{m.cuentaContable.descripcion}</Tooltip>
                  </TableCell>
                  <TableCell className="text-right">
                    <Importe tipo={m.tipo} importe={m.importe} moneda={m.cuentaMoneda.moneda} />
                  </TableCell>
                  <TableCell>
                    <EstadoBadge estado={m.estadoControl} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div data-no-exportar className="mt-3 flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} movimiento(s)</span>
        <span className="flex items-center gap-3">
          {pagina > 1 && <Link href={qs(pagina - 1)} className="underline-offset-4 hover:underline">← Anterior</Link>}
          Página {pagina} de {paginas}
          {pagina < paginas && <Link href={qs(pagina + 1)} className="underline-offset-4 hover:underline">Siguiente →</Link>}
        </span>
      </div>
    </>
  );
}
