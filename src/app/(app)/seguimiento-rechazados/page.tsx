import Link from "next/link";
import { Buscador } from "@/components/buscador";
import { ClienteFiltro } from "@/components/cliente-field";
import { FechaInput } from "@/components/fecha-input";
import { FiltrosAuto } from "@/components/filtros-form";
import { Importe } from "@/components/movimientos";
import { PageHeader } from "@/components/page-header";
import { Selector } from "@/components/selector";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { opcionesCuentas } from "@/lib/access";
import { requirePermiso } from "@/lib/auth/guards";
import { INCLUIR_CHEQUE } from "@/lib/cheques";
import { opcionesClientes } from "@/lib/clientes";
import { claveCliente } from "@/lib/clientes-clave";
import { db } from "@/lib/db";
import { fmtFecha } from "@/lib/format";
import { textoCliente } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import { DATOS_SEGUIMIENTO } from "@/lib/seguimiento";
import type { Prisma } from "@/generated/prisma/client";
import { esISO, str } from "../consultas/filtros";

export default async function SeguimientoPage({ searchParams }: PageProps<"/seguimiento-rechazados">) {
  const user = await requirePermiso("movimientos.gestionar");
  const sp = await searchParams;
  const ver = ["cerrados", "todos"].includes(str(sp.ver)) ? str(sp.ver) : "";
  const sociedad = Number(str(sp.sociedad)) || null;
  const clienteId = Number(str(sp.cliente)) || null;
  const tipo = str(sp.tipo) === "INGRESO" || str(sp.tipo) === "EGRESO" ? (str(sp.tipo) as "INGRESO" | "EGRESO") : null;
  const desde = esISO(str(sp.desde)) ? str(sp.desde) : "";
  const hasta = esISO(str(sp.hasta)) ? str(sp.hasta) : "";
  const q = str(sp.q).trim().slice(0, 100);

  const base: Prisma.MovimientoWhereInput = { ...(await whereAcceso(user)), medioPago: "CHEQUE", chequeEstado: "RECHAZADO" };
  // Sin fila de seguimiento todavía no se cargó nada: está abierto.
  const abierto: Prisma.MovimientoWhereInput = { OR: [{ seguimiento: null }, { seguimiento: { cerrado: false } }] };
  const where: Prisma.MovimientoWhereInput = {
    AND: [
      base,
      ver === "cerrados" ? { seguimiento: { cerrado: true } } : ver === "todos" ? {} : abierto,
      sociedad ? { cuentaMoneda: { cuentaBancaria: { sociedadId: sociedad } } } : {},
      clienteId ? { clienteId } : {},
      tipo ? { tipo } : {},
      desde ? { chequeRechazadoEn: { gte: new Date(`${desde}T00:00:00Z`) } } : {},
      hasta ? { chequeRechazadoEn: { lte: new Date(`${hasta}T00:00:00Z`) } } : {},
      q
        ? {
            OR: [
              { numeroCheque: { contains: q } },
              { detalle: { contains: q, mode: "insensitive" } },
              { cliente: { clave: { contains: claveCliente(q) || q } } },
              { seguimiento: { notaDebitoNumero: { contains: q, mode: "insensitive" } } },
              { seguimiento: { numeroOrdenPago: { contains: q, mode: "insensitive" } } },
              { seguimiento: { entregadoA: { contains: q, mode: "insensitive" } } },
              { notasCheque: { some: { texto: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {},
    ],
  };

  const [cheques, abiertos, total, clientes, cuentas] = await Promise.all([
    db.movimiento.findMany({
      where,
      orderBy: [{ chequeRechazadoEn: "desc" }, { id: "desc" }],
      include: {
        ...INCLUIR_CHEQUE,
        seguimiento: true,
        notasCheque: { orderBy: { fecha: "desc" }, take: 1, select: { texto: true, fecha: true, usuario: { select: { nombre: true } } } },
        _count: { select: { notasCheque: true } },
      },
    }),
    db.movimiento.count({ where: { AND: [base, abierto] } }),
    db.movimiento.count({ where: base }),
    opcionesClientes(),
    opcionesCuentas(user),
  ]);
  const sociedades = [...new Map(cuentas.map((c) => [c.sociedadId, { id: c.sociedadId, label: c.sociedad }])).values()];
  const hayFiltros = !!(ver || sociedad || clienteId || tipo || desde || hasta || q);

  return (
    <>
      <PageHeader
        titulo="Seguimiento de Cheques Rechazados"
        descripcion={`${abiertos} con seguimiento abierto, de ${total} cheque(s) rechazado(s) en total.`}
      />

      <FiltrosAuto className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="ver">Seguimiento</Label>
          <Selector
            id="ver" name="ver" defaultValue={ver}
            vacio="Sin cerrar"
            opciones={[{ id: "cerrados", label: "Cerrados" }, { id: "todos", label: "Historial completo" }]}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="sociedad">Empresa</Label>
          <Selector id="sociedad" name="sociedad" defaultValue={sociedad ?? ""} vacio="Todas" opciones={sociedades} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="cliente">Cliente</Label>
          <ClienteFiltro clientes={clientes} valor={clientes.find((c) => c.id === clienteId) ?? null} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="tipo">Tipo</Label>
          <Selector
            id="tipo" name="tipo" defaultValue={tipo ?? ""}
            vacio="Todos"
            opciones={[{ id: "INGRESO", label: "Recibidos" }, { id: "EGRESO", label: "Emitidos" }]}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="desde">Rechazados desde</Label>
          <FechaInput id="desde" name="desde" defaultValue={desde} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="hasta">Hasta</Label>
          <FechaInput id="hasta" name="hasta" defaultValue={hasta} />
        </div>
        <div className="grid min-w-56 flex-1 gap-1.5 sm:max-w-sm">
          <Label htmlFor="q">Buscar</Label>
          <Buscador id="q" defaultValue={q} placeholder="N° de cheque, nota de débito, notas…" />
        </div>
        {hayFiltros && (
          <Link href="/seguimiento-rechazados" className="pb-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline">Limpiar</Link>
        )}
      </FiltrosAuto>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rechazo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Cheque</TableHead>
              <TableHead className="text-right">Importe</TableHead>
              <TableHead className="min-w-20 whitespace-normal">N° nota de débito</TableHead>
              <TableHead className="min-w-20 whitespace-normal">Fecha nota de débito</TableHead>
              <TableHead className="min-w-20 whitespace-normal">Pago al proveedor</TableHead>
              <TableHead className="min-w-20 whitespace-normal">N° orden de pago</TableHead>
              <TableHead className="min-w-20 whitespace-normal">Fecha de cobro</TableHead>
              <TableHead className="min-w-20 whitespace-normal">Devolución / endoso</TableHead>
              <TableHead className="hidden 2xl:table-cell">Última nota</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cheques.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                  {total === 0
                    ? "No hay cheques rechazados. Cuando marques uno como rechazado en Cheques, aparece acá."
                    : !hayFiltros
                      ? "No queda ningún seguimiento abierto."
                      : "No hay cheques rechazados para este filtro."}
                </TableCell>
              </TableRow>
            )}
            {cheques.map((c) => {
              const s = c.seguimiento;
              return (
                <TableRow key={c.id}>
                  <TableCell className="text-sm whitespace-nowrap">
                    <div className="font-medium">{fmtFecha(c.chequeRechazadoEn)}</div>
                    <div className="max-w-40 text-xs whitespace-normal text-red-700 dark:text-red-400">{c.chequeMotivo}</div>
                  </TableCell>
                  <TableCell><EstadoSeguimiento cerrado={!!s?.cerrado} /></TableCell>
                  <TableCell className="min-w-44">
                    <Link href={`/seguimiento-rechazados/${c.id}`} className="font-medium underline underline-offset-4">N° {c.numeroCheque}</Link>
                    <div className="text-sm whitespace-normal">{textoCliente(c) ?? c.detalle}</div>
                    <div className="text-xs whitespace-normal text-muted-foreground">
                      {c.tipo === "INGRESO" ? "Recibido" : "Emitido"} · {c.cuentaMoneda.cuentaBancaria.sociedad.nombre}
                    </div>
                    {c.notasCheque[0] && (
                      <p className="mt-1 line-clamp-2 border-l-2 pl-2 text-xs whitespace-normal 2xl:hidden" title={c.notasCheque[0].texto}>
                        {c.notasCheque[0].texto}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right"><Importe tipo={c.tipo} importe={c.importe} moneda={c.cuentaMoneda.moneda} /></TableCell>
                  {DATOS_SEGUIMIENTO.map(([campo]) => {
                    const v = s?.[campo];
                    return (
                      <TableCell key={campo} className="text-sm whitespace-nowrap">
                        {v ? (v instanceof Date ? fmtFecha(v) : v) : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                    );
                  })}
                  <TableCell className="hidden min-w-44 max-w-64 text-xs whitespace-normal 2xl:table-cell">
                    {c.notasCheque[0] ? (
                      <>
                        <p className="line-clamp-2">{c.notasCheque[0].texto}</p>
                        <p className="text-muted-foreground">
                          {c.notasCheque[0].usuario.nombre}
                          {c._count.notasCheque > 1 && ` · ${c._count.notasCheque} notas`}
                        </p>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Sin notas</span>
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

function EstadoSeguimiento({ cerrado }: { cerrado: boolean }) {
  return cerrado ? (
    <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">Cerrado</Badge>
  ) : (
    <Badge variant="secondary" className="bg-amber-500/15 text-amber-800 dark:text-amber-300">Abierto</Badge>
  );
}
