import Link from "next/link";
import { FiltrosAuto } from "@/components/filtros-form";
import { ClienteFiltro } from "@/components/cliente-field";
import { FechaInput } from "@/components/fecha-input";
import { PageHeader } from "@/components/page-header";
import { Selector } from "@/components/selector";
import { EstadoBadge, Importe } from "@/components/movimientos";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { alertaCheque, carteraAl, DIAS_ALERTA, DIAS_PLAZO_CHEQUE, diasHasta, INCLUIR_CHEQUE, resumenCartera, vencimiento, whereCartera } from "@/lib/cheques";
import { opcionesClientes } from "@/lib/clientes";
import { opcionesCuentas } from "@/lib/access";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte, toInputDate } from "@/lib/format";
import { hoyISO, textoCliente } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import { cn } from "@/lib/utils";
import type { Prisma } from "@/generated/prisma/client";
import { ChequeAcciones } from "./cheque-acciones";

const VISTAS = {
  recibidos: { label: "Recibidos en cartera", desc: "Cheques de ingresos todavía no acreditados en la cuenta." },
  emitidos: { label: "Emitidos pendientes", desc: "Cheques de egresos todavía no debitados de la cuenta." },
  saldo: { label: "Saldo en cartera", desc: "" },
  imputados: { label: "Imputados", desc: "Cheques que ya impactaron en la cuenta (últimos 200)." },
  rechazados: { label: "Rechazados", desc: "Cheques rechazados por el banco. No cuentan en saldos ni proyecciones." },
} as const;
type Vista = keyof typeof VISTAS;

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const esISO = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const aFecha = (v: string) => new Date(`${v}T00:00:00Z`);

export default async function ChequesPage({ searchParams }: PageProps<"/cheques">) {
  const user = await requirePermiso("movimientos.gestionar");
  const sp = await searchParams;
  const vista: Vista = str(sp.vista) in VISTAS ? (str(sp.vista) as Vista) : "recibidos";
  const sociedad = Number(str(sp.sociedad)) || null;
  const clienteId = Number(str(sp.cliente)) || null;
  // Rango de fechas: de rechazo en "Rechazados", de pago en las demás.
  const desde = esISO(str(sp.desde)) ? str(sp.desde) : "";
  const hasta = esISO(str(sp.hasta)) ? str(sp.hasta) : "";
  const tipo = str(sp.tipo) === "INGRESO" || str(sp.tipo) === "EGRESO" ? (str(sp.tipo) as "INGRESO" | "EGRESO") : null;
  // "Saldo en cartera": al cierre de un día, o los que se cobran/pagan entre dos fechas.
  const entre = str(sp.modo) === "entre";
  const dia = esISO(str(sp.dia)) ? str(sp.dia) : hoyISO();

  const rango = desde || hasta ? { ...(desde ? { gte: aFecha(desde) } : {}), ...(hasta ? { lte: aFecha(hasta) } : {}) } : undefined;
  const filtro: Prisma.MovimientoWhereInput = {
    ...(sociedad ? { cuentaMoneda: { cuentaBancaria: { sociedadId: sociedad } } } : {}),
    ...(clienteId && vista !== "emitidos" ? { clienteId } : {}),
  };
  const acceso = await whereAcceso(user);
  const cartera = await whereCartera(user);
  const where: Record<Vista, Prisma.MovimientoWhereInput> = {
    recibidos: { ...cartera, tipo: "INGRESO", fechaPagoEfectiva: rango },
    emitidos: { ...cartera, tipo: "EGRESO", fechaPagoEfectiva: rango },
    saldo: { ...cartera, ...(tipo ? { tipo } : {}), fechaPagoEfectiva: rango },
    imputados: { ...acceso, medioPago: "CHEQUE", chequeEstado: "IMPUTADO", estadoControl: { not: "RECHAZADO" }, fechaPagoEfectiva: rango },
    rechazados: { ...acceso, medioPago: "CHEQUE", chequeEstado: "RECHAZADO", ...(tipo ? { tipo } : {}), chequeRechazadoEn: rango },
  };

  const [resumen, clientes, cuentas, cheques] = await Promise.all([
    resumenCartera(user, clienteId && vista !== "emitidos" ? { clienteId } : {}),
    opcionesClientes(),
    opcionesCuentas(user),
    vista === "saldo" && !entre
      ? carteraAl(user, aFecha(dia), { AND: [filtro, tipo ? { tipo } : {}] })
      : db.movimiento.findMany({
          where: { AND: [where[vista], filtro] },
          orderBy:
            vista === "imputados"
              ? [{ fechaPagoEfectiva: "desc" }, { id: "desc" }]
              : vista === "rechazados"
                ? [{ chequeRechazadoEn: "desc" }, { id: "desc" }]
                : [{ fechaPagoEfectiva: "asc" }, { id: "asc" }],
          take: str(sp.exportar) === "1" ? undefined : vista === "imputados" ? 200 : vista === "rechazados" ? 500 : undefined,
          include: INCLUIR_CHEQUE,
        }),
  ]);
  const sociedades = [...new Map(cuentas.map((c) => [c.sociedadId, { id: c.sociedadId, label: c.sociedad }])).values()];
  const cliente = clientes.find((c) => c.id === clienteId) ?? null;

  const totales = { ARS: 0, USD: 0 };
  for (const c of cheques) totales[c.cuentaMoneda.moneda] += Number(c.importe);

  const href = (v: Vista, s: number | null = sociedad) => `/cheques?vista=${v}${s ? `&sociedad=${s}` : ""}${clienteId ? `&cliente=${clienteId}` : ""}`;
  const hayFiltros = !!(sociedad || clienteId || desde || hasta || tipo || sp.dia || sp.modo);
  const conAcciones = vista !== "saldo";
  // Saldo por tipo y moneda (vista "Saldo en cartera").
  const saldos = (["INGRESO", "EGRESO"] as const)
    .filter((t) => !tipo || t === tipo)
    .map((t) => {
      const de = cheques.filter((c) => c.tipo === t);
      const suma = (m: "ARS" | "USD") => de.filter((c) => c.cuentaMoneda.moneda === m).reduce((x, c) => x + Number(c.importe), 0);
      const porSociedad = new Map<string, { cantidad: number; ARS: number; USD: number }>();
      for (const c of de) {
        const nombre = c.cuentaMoneda.cuentaBancaria.sociedad.nombre;
        const r = porSociedad.get(nombre) ?? { cantidad: 0, ARS: 0, USD: 0 };
        r.cantidad++;
        r[c.cuentaMoneda.moneda] += Number(c.importe);
        porSociedad.set(nombre, r);
      }
      return { tipo: t, cantidad: de.length, ARS: suma("ARS"), USD: suma("USD"), porSociedad: [...porSociedad].sort(([a], [b]) => a.localeCompare(b)) };
    });
  const fechaTexto = (iso: string) => iso.split("-").reverse().join("/");
  const descripcion =
    vista !== "saldo"
      ? VISTAS[vista].desc
      : !entre
        ? dia > hoyISO()
          ? `Cheques que van a seguir en cartera al ${fechaTexto(dia)}: los de hoy, menos los que se cobran o pagan hasta ese día. Los que ya pasaron su fecha de pago sin impactar siguen contando.`
          : `Cheques que estaban en cartera al cierre del ${fechaTexto(dia)}.`
        : `Cheques en cartera con fecha de pago ${desde && hasta ? `entre el ${fechaTexto(desde)} y el ${fechaTexto(hasta)}` : desde ? `desde el ${fechaTexto(desde)}` : hasta ? `hasta el ${fechaTexto(hasta)}` : "en cualquier fecha"}.`;
  const enCartera = vista === "recibidos" || vista === "emitidos";

  return (
    <>
      <PageHeader
        titulo="Cheques"
        descripcion={`Cartera de cheques recibidos y emitidos. Plazo de presentación: ${DIAS_PLAZO_CHEQUE} días desde la fecha de pago original; avisa ${DIAS_ALERTA * 24} hs antes de vencer.`}
      />

      {/* Resumen por sociedad */}
      {resumen.length > 0 && vista !== "saldo" && (
        <div data-no-exportar className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 print:hidden">
          {resumen.map((r) => (
            <Link
              key={r.sociedadId}
              href={href(enCartera ? vista : "recibidos", sociedad === r.sociedadId ? null : r.sociedadId)}
              className={cn("rounded-xl border p-4 transition-colors hover:bg-muted/40", sociedad === r.sociedadId && "border-primary/60 bg-primary/5")}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-medium">{r.sociedad}</h2>
                {r.vencidos > 0 && (
                  <Badge variant="secondary" className="bg-red-500/15 text-red-800 dark:text-red-300">
                    {r.vencidos} vencido(s)
                  </Badge>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {(["recibidos", "emitidos"] as const).map((k) => (
                  <div key={k}>
                    <dt className="text-xs text-muted-foreground">{k === "recibidos" ? "Recibidos" : "Emitidos"}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{r[k].cantidad}</dd>
                    {r[k].ARS > 0 && <dd className="text-xs tabular-nums">{fmtImporte(r[k].ARS, "ARS")}</dd>}
                    {r[k].USD > 0 && <dd className="text-xs tabular-nums">{fmtImporte(r[k].USD, "USD")}</dd>}
                  </div>
                ))}
              </dl>
            </Link>
          ))}
        </div>
      )}

      {/* Vistas */}
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <div className="inline-flex max-w-full flex-wrap rounded-lg border p-0.5">
          {(Object.keys(VISTAS) as Vista[]).map((v) => (
            <Link
              key={v}
              href={href(v)}
              className={cn("rounded-md px-3 py-1.5 text-sm", vista === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {VISTAS[v].label}
            </Link>
          ))}
        </div>
        {vista === "rechazados" && (
          <Link href="/seguimiento-rechazados" className="text-sm underline underline-offset-4">Ver el seguimiento de rechazados →</Link>
        )}
      </div>

      <FiltrosAuto className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
        <input type="hidden" name="vista" value={vista} />
        <div className="grid gap-1">
          <Etiqueta htmlFor="sociedad">Empresa</Etiqueta>
          <Selector id="sociedad" name="sociedad" defaultValue={sociedad ?? ""} vacio="Todas" opciones={sociedades} />
        </div>
        {vista !== "emitidos" && (
          <div className="grid gap-1">
            <Etiqueta htmlFor="cliente">Cliente</Etiqueta>
            <ClienteFiltro clientes={clientes} valor={cliente} />
          </div>
        )}
        {(vista === "saldo" || vista === "rechazados") && (
          <div className="grid gap-1">
            <Etiqueta htmlFor="tipo">Tipo</Etiqueta>
            <Selector
              id="tipo" name="tipo" defaultValue={tipo ?? ""}
              vacio="Todos"
              opciones={[{ id: "INGRESO", label: "Recibidos" }, { id: "EGRESO", label: "Emitidos" }]}
            />
          </div>
        )}
        {vista === "saldo" && (
          <div className="grid gap-1">
            <Etiqueta htmlFor="modo">Consultar saldo</Etiqueta>
            <Selector id="modo" name="modo" defaultValue={entre ? "entre" : ""} vacio="A una fecha" opciones={[{ id: "entre", label: "Entre fechas de pago" }]} />
          </div>
        )}
        {vista === "saldo" && !entre ? (
          <div className="grid gap-1">
            <Etiqueta htmlFor="dia">Al día</Etiqueta>
            <FechaInput id="dia" name="dia" defaultValue={dia} required />
          </div>
        ) : (
          <>
            <div className="grid gap-1">
              <Etiqueta htmlFor="desde">{vista === "rechazados" ? "Rechazados desde" : "Fecha de pago desde"}</Etiqueta>
              <FechaInput id="desde" name="desde" defaultValue={desde} />
            </div>
            <div className="grid gap-1">
              <Etiqueta htmlFor="hasta">Hasta</Etiqueta>
              <FechaInput id="hasta" name="hasta" defaultValue={hasta} />
            </div>
          </>
        )}
        {hayFiltros && (
          <Link href={`/cheques?vista=${vista}`} className="pb-1.5 text-muted-foreground underline-offset-4 hover:underline">
            Limpiar
          </Link>
        )}
      </FiltrosAuto>

      {vista === "saldo" && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {saldos.map((r) => (
            <dl key={r.tipo} className="rounded-xl border p-4">
              <dt className="text-sm text-muted-foreground">
                {r.tipo === "INGRESO" ? "Recibidos (a cobrar)" : "Emitidos (a pagar)"} · {r.cantidad} cheque(s)
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{fmtImporte(r.ARS, "ARS")}</dd>
              {r.USD > 0 && <dd className="text-lg font-semibold tabular-nums">{fmtImporte(r.USD, "USD")}</dd>}
              {r.porSociedad.length > 1 && (
                <div className="mt-3 grid gap-1 border-t pt-3 text-sm">
                  {r.porSociedad.map(([nombre, s]) => (
                    <div key={nombre} className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">{nombre} · {s.cantidad}</dt>
                      <dd className="text-right tabular-nums">
                        {s.ARS > 0 && <div>{fmtImporte(s.ARS, "ARS")}</div>}
                        {s.USD > 0 && <div>{fmtImporte(s.USD, "USD")}</div>}
                      </dd>
                    </div>
                  ))}
                </div>
              )}
            </dl>
          ))}
        </div>
      )}
      <p className="mb-3 text-sm text-muted-foreground">
        {descripcion}
        {cheques.length > 0 && vista !== "saldo" && (
          <>
            {" "}· {cheques.length} cheque(s)
            {totales.ARS > 0 && ` · ${fmtImporte(totales.ARS, "ARS")}`}
            {totales.USD > 0 && ` · ${fmtImporte(totales.USD, "USD")}`}
          </>
        )}
      </p>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha de pago</TableHead>
              <TableHead>Cheque</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="hidden 2xl:table-cell">Detalle</TableHead>
              <TableHead className="text-right">Importe</TableHead>
              <TableHead>{vista === "imputados" ? "Imputado el" : vista === "rechazados" ? "Rechazo" : "Vence"}</TableHead>
              {conAcciones && <TableHead className="text-right" data-no-exportar>Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {cheques.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No hay cheques en esta vista.
                </TableCell>
              </TableRow>
            )}
            {cheques.map((c) => {
              const cb = c.cuentaMoneda.cuentaBancaria;
              const alerta = enCartera ? alertaCheque(c.fechaPagoOriginal) : null;
              const vence = c.fechaPagoOriginal ? vencimiento(c.fechaPagoOriginal) : null;
              const dias = vence ? diasHasta(vence) : null;
              const reprogramado = c.fechaPagoOriginal && c.fechaPagoEfectiva && c.fechaPagoOriginal.getTime() !== c.fechaPagoEfectiva.getTime();
              return (
                <TableRow key={c.id} className={cn(alerta === "vencido" && "bg-red-500/5", alerta === "por_vencer" && "bg-amber-500/5")}>
                  <TableCell className="whitespace-nowrap text-sm">
                    <div className="font-medium">{fmtFecha(c.fechaPagoEfectiva)}</div>
                    {reprogramado && <div className="text-xs text-muted-foreground">orig. {fmtFecha(c.fechaPagoOriginal)}</div>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="font-mono text-sm">N° {c.numeroCheque}</div>
                    <div className="text-xs text-muted-foreground">
                      {c.chequeTipo === "ELECTRONICO" ? "eCheq" : "Físico"} · {cb.sociedad.nombre}
                    </div>
                    <div className="max-w-56 whitespace-normal 2xl:hidden">
                      <Link href={`/movimientos/${c.id}`} className="line-clamp-1 text-sm underline-offset-4 hover:underline">{c.detalle}</Link>
                      {c.estadoControl !== "APROBADO" && <EstadoBadge estado={c.estadoControl} />}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-48 text-sm whitespace-normal">
                    {textoCliente(c) ?? <span className="text-muted-foreground">{c.tipo === "INGRESO" ? "Sin cliente" : "—"}</span>}
                  </TableCell>
                  <TableCell className="hidden max-w-64 2xl:table-cell">
                    <Link href={`/movimientos/${c.id}`} className="line-clamp-2 underline-offset-4 hover:underline">
                      {c.detalle}
                    </Link>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {cb.banco} {cb.numero}
                      {c.estadoControl !== "APROBADO" && <EstadoBadge estado={c.estadoControl} />}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Importe tipo={c.tipo} importe={c.importe} moneda={c.cuentaMoneda.moneda} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {vista === "imputados" ? (
                      fmtFecha(c.fechaPagoEfectiva)
                    ) : vista === "rechazados" ? (
                      <>
                        <div>{fmtFecha(c.chequeRechazadoEn)}</div>
                        <div className="max-w-48 whitespace-normal text-xs text-red-700 dark:text-red-400">{c.chequeMotivo}</div>
                        <div className="text-xs text-muted-foreground">{c.tipo === "INGRESO" ? "Recibido" : "Emitido"}</div>
                        <Link href={`/seguimiento-rechazados/${c.id}`} className="text-xs underline underline-offset-4">Seguimiento</Link>
                      </>
                    ) : (
                      <>
                        <div>{fmtFecha(vence)}</div>
                        {dias !== null && (
                          <div
                            className={cn(
                              "text-xs",
                              alerta === "vencido" ? "font-medium text-red-700 dark:text-red-400" : alerta === "por_vencer" ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground",
                            )}
                          >
                            {dias < 0 ? `Vencido hace ${-dias} día(s)` : dias === 0 ? "Vence hoy" : `Faltan ${dias} día(s)`}
                          </div>
                        )}
                      </>
                    )}
                  </TableCell>
                  {conAcciones && <TableCell className="text-right print:hidden">
                    <ChequeAcciones
                      id={c.id}
                      estado={c.chequeEstado ?? "PENDIENTE"}
                      fechaEfectiva={toInputDate(c.fechaPagoEfectiva)}
                      fechaMinima={toInputDate(c.fechaPagoOriginal)}
                    />
                  </TableCell>}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function Etiqueta({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return <label htmlFor={htmlFor} className="text-xs text-muted-foreground">{children}</label>;
}
