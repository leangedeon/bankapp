import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { FormMessage } from "@/components/form";
import { EstadoBadge, Importe } from "@/components/movimientos";
import { requireUser } from "@/lib/auth/guards";
import { puede } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { fmtFecha, fmtFechaHora, fmtImporte, toInputDate, toInputImporte } from "@/lib/format";
import { ACCION_HISTORIAL_LABEL, CAMPO_LABEL, CHEQUE_ESTADO_LABEL, CHEQUE_LABEL, MEDIO_LABEL, MEDIOS_SIN_COMPROBANTE, nombreDia, TIPO_LABEL } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import { idParam } from "@/lib/zod-helpers";
import { ChequeAcciones } from "../../cheques/cheque-acciones";
import { vencimiento } from "@/lib/cheques";
import { ControlActions, ReenviarAction } from "../control-actions";
import { MovimientoForm } from "../movimiento-form";
import { opcionesFormulario } from "../opciones";

export default async function MovimientoPage({ params, searchParams }: PageProps<"/movimientos/[id]">) {
  const user = await requireUser();
  const gestiona = puede(user, "movimientos.gestionar");
  const valida = puede(user, "pendientes.validar");
  if (!gestiona && !valida) redirect("/sin-permiso");

  const id = idParam.safeParse((await params).id);
  if (!id.success) notFound();
  const { creado } = await searchParams;

  const m = await db.movimiento.findFirst({
    where: { id: id.data, ...(await whereAcceso(user)) },
    include: {
      cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: true } } } },
      cuentaContable: true,
      cliente: { select: { id: true, nombre: true } },
      creadoPor: { select: { nombre: true } },
      controladoPor: { select: { nombre: true } },
      historial: { orderBy: { fecha: "desc" }, include: { usuario: { select: { nombre: true } } } },
    },
  });
  if (!m) notFound();
  // El validador solo ve movimientos pendientes de control.
  if (!gestiona && m.estadoControl !== "PENDIENTE") redirect("/sin-permiso");

  const cb = m.cuentaMoneda.cuentaBancaria;
  const moneda = m.cuentaMoneda.moneda;
  const puedeControlar = valida && m.estadoControl === "PENDIENTE";

  const opciones = gestiona ? await opcionesFormulario(user, m) : null;
  const nombres = await nombresReferencias(m.historial.map((h) => h.cambios));

  const datos: [string, React.ReactNode][] = [
    ["Tipo", TIPO_LABEL[m.tipo]],
    ["Fecha", `${fmtFecha(m.fecha)} · ${nombreDia(m.fecha)}`],
    ["Cuenta", `${cb.sociedad.nombre} · ${cb.banco} ${cb.numero} · ${moneda}`],
    ["Cuenta contable", `${m.cuentaContable.codigo} · ${m.cuentaContable.descripcion}`],
    ["Importe", <Importe key="i" tipo={m.tipo} importe={m.importe} moneda={moneda} className="font-medium" />],
    ["Medio de pago", MEDIO_LABEL[m.medioPago] + (m.chequeTipo ? ` · ${CHEQUE_LABEL[m.chequeTipo]}` : "")],
  ];
  if (m.medioPago === "CHEQUE") {
    datos.push(["N° de cheque", m.numeroCheque]);
    datos.push(["Fecha de pago original", fmtFecha(m.fechaPagoOriginal)]);
    datos.push(["Fecha de pago efectiva", fmtFecha(m.fechaPagoEfectiva)]);
    if (m.chequeEstado) datos.push(["Estado del cheque", CHEQUE_ESTADO_LABEL[m.chequeEstado]]);
    if (m.chequeEstado === "RECHAZADO") {
      datos.push(["Rechazado el", fmtFecha(m.chequeRechazadoEn)]);
      datos.push(["Motivo del rechazo", m.chequeMotivo]);
    }
    if (m.fechaPagoOriginal && m.chequeEstado === "PENDIENTE") datos.push(["Vence (presentación)", fmtFecha(vencimiento(m.fechaPagoOriginal))]);
  }
  if (m.tipo === "INGRESO" && !MEDIOS_SIN_COMPROBANTE.includes(m.medioPago)) {
    datos.push(["Cliente", m.cliente?.nombre ?? "—"]);
    if (m.codigoCliente != null) datos.push(["Código de cliente (anterior)", m.codigoCliente]);
    datos.push(["N° de recibo", m.numeroRecibo ?? "Sin cargar"]);
  }
  if (m.tipo === "EGRESO" && m.numeroOrdenPago) datos.push(["N° de orden de pago", m.numeroOrdenPago]);
  if (m.detalleOriginal !== m.detalle) datos.push(["Detalle original", m.detalleOriginal]);
  if (m.detalleExtracto && m.detalleExtracto !== m.detalle) datos.push(["Detalle en el extracto", m.detalleExtracto]);
  datos.push(["Conciliación", m.estadoConciliacion === "CONCILIADO" ? "Conciliado con el extracto" : "Sin conciliar"]);
  if (m.observaciones) datos.push(["Observaciones", <span key="o" className="whitespace-pre-wrap">{m.observaciones}</span>]);
  datos.push(["Cargado por", `${m.creadoPor.nombre} · ${fmtFechaHora(m.creadoEn)}`]);
  if (m.controladoPor) datos.push(["Controlado por", `${m.controladoPor.nombre} · ${fmtFechaHora(m.controladoEn)}`]);

  return (
    <>
      <PageHeader
        titulo={`Movimiento #${m.id}`}
        descripcion={
          gestiona ? (
            <Link href="/movimientos" className="underline-offset-4 hover:underline">Movimientos</Link>
          ) : (
            <Link href="/pendientes" className="underline-offset-4 hover:underline">Pendientes de control</Link>
          )
        }
      >
        <EstadoBadge estado={m.estadoControl} />
      </PageHeader>

      {creado === "1" && (
        <div className="mb-6 max-w-3xl">
          <FormMessage state={{ message: "Movimiento guardado y enviado a control." }} />
        </div>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-8">
          <section className="rounded-xl border p-5">
            <h2 className="mb-1 text-lg font-medium">{m.detalle}</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {datos.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          {m.estadoControl === "RECHAZADO" && (
            <section className="grid gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-5">
              <div>
                <h2 className="font-medium text-red-800 dark:text-red-300">Rechazado</h2>
                <p className="text-sm">Motivo: {m.motivoRechazo}</p>
              </div>
              {gestiona && (
                <>
                  <p className="text-xs text-muted-foreground">Corregí lo necesario más abajo y reenvialo a control.</p>
                  <ReenviarAction id={m.id} />
                </>
              )}
            </section>
          )}

          {gestiona && m.medioPago === "CHEQUE" && m.chequeEstado && m.estadoControl !== "RECHAZADO" && (
            <section className="rounded-xl border p-5 print:hidden">
              <h2 className="mb-1 font-medium">Cheque</h2>
              <p className="mb-3 text-xs text-muted-foreground">
                {m.chequeEstado === "PENDIENTE"
                  ? "Cuando figure en el extracto, imputalo con esa fecha. Si se va a presentar más adelante, reprogramalo."
                  : m.chequeEstado === "IMPUTADO"
                    ? "Ya impactó en la cuenta. Si fue un error, volvelo a cartera; si el banco lo rechazó, marcalo como rechazado."
                    : "Cheque rechazado: no cuenta en saldos ni proyecciones. Si fue un error, deshacé el rechazo."}
                {m.chequeEstado === "RECHAZADO" && (
                  <>
                    {" "}
                    <Link href={`/seguimiento-rechazados/${m.id}`} className="font-medium text-foreground underline underline-offset-4">
                      Ver su seguimiento
                    </Link>
                  </>
                )}
              </p>
              <ChequeAcciones
                id={m.id}
                estado={m.chequeEstado}
                fechaEfectiva={toInputDate(m.fechaPagoEfectiva)}
                fechaMinima={toInputDate(m.fechaPagoOriginal)}
                layout="bloque"
              />
            </section>
          )}

          {puedeControlar && (
            <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 print:hidden">
              <h2 className="mb-3 font-medium">Control</h2>
              <ControlActions id={m.id} />
            </section>
          )}

          {gestiona && opciones && (
            <section className="print:hidden">
              <h2 className="mb-1 font-medium">Editar</h2>
              <p className="mb-4 text-xs text-muted-foreground">
                {m.estadoControl === "APROBADO"
                  ? "El movimiento sigue aprobado; cada cambio queda en el historial. El detalle y la fecha de pago originales no se modifican."
                  : "Cada cambio queda en el historial."}
              </p>
              <MovimientoForm
                cuentas={opciones.cuentas}
                contables={opciones.contables}
                clientes={opciones.clientes}
                movimiento={{
                  id: m.id,
                  estadoControl: m.estadoControl,
                  tipo: m.tipo,
                  cuentaMonedaId: m.cuentaMonedaId,
                  cuentaContableId: m.cuentaContableId,
                  fecha: toInputDate(m.fecha),
                  importe: toInputImporte(m.importe),
                  detalle: m.detalle,
                  detalleOriginal: m.detalleOriginal,
                  medioPago: m.medioPago,
                  chequeTipo: m.chequeTipo,
                  numeroCheque: m.numeroCheque,
                  fechaPagoOriginal: toInputDate(m.fechaPagoOriginal),
                  fechaPagoEfectiva: toInputDate(m.fechaPagoEfectiva),
                  cliente: m.cliente,
                  codigoCliente: m.codigoCliente,
                  numeroRecibo: m.numeroRecibo,
                  numeroOrdenPago: m.numeroOrdenPago,
                  observaciones: m.observaciones,
                }}
              />
            </section>
          )}
        </div>

        <aside className="xl:sticky xl:top-6 xl:self-start">
          <h2 className="mb-3 font-medium">Historial de cambios</h2>
          <ol className="relative grid gap-4 border-l pl-5">
            {m.historial.map((h) => (
              <li key={String(h.id)} className="relative">
                <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full border-2 border-background bg-foreground/40" />
                <p className="text-sm font-medium">{ACCION_HISTORIAL_LABEL[h.accion]}</p>
                <p className="text-xs text-muted-foreground">
                  {h.usuario.nombre} · {fmtFechaHora(h.fecha)}
                </p>
                {h.comentario && <p className="mt-1 text-sm">{h.comentario}</p>}
                {h.cambios && typeof h.cambios === "object" && !Array.isArray(h.cambios) && (
                  <ul className="mt-1.5 grid gap-1 text-xs">
                    {Object.entries(h.cambios as Record<string, { antes: unknown; despues: unknown }>).map(([campo, c]) => (
                      <li key={campo} className="rounded bg-muted/50 px-2 py-1">
                        <span className="font-medium">{CAMPO_LABEL[campo] ?? campo}:</span>{" "}
                        <span className="text-muted-foreground line-through">{mostrar(campo, c.antes, nombres, moneda)}</span>
                        {" → "}
                        <span>{mostrar(campo, c.despues, nombres, moneda)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}

type Nombres = { cuentas: Map<number, string>; contables: Map<number, string>; clientes: Map<number, string> };

/** Resuelve los nombres de cuentas y cuentas contables que aparecen en el historial. */
async function nombresReferencias(cambios: unknown[]): Promise<Nombres> {
  const cIds = new Set<number>();
  const ccIds = new Set<number>();
  const cliIds = new Set<number>();
  for (const c of cambios) {
    if (!c || typeof c !== "object") continue;
    const r = c as Record<string, { antes: unknown; despues: unknown }>;
    for (const v of [r.cuentaMonedaId?.antes, r.cuentaMonedaId?.despues]) if (typeof v === "number") cIds.add(v);
    for (const v of [r.cuentaContableId?.antes, r.cuentaContableId?.despues]) if (typeof v === "number") ccIds.add(v);
    for (const v of [r.clienteId?.antes, r.clienteId?.despues]) if (typeof v === "number") cliIds.add(v);
  }
  const [cuentas, contables, clientes] = await Promise.all([
    cIds.size
      ? db.cuentaMoneda.findMany({ where: { id: { in: [...cIds] } }, include: { cuentaBancaria: true } })
      : [],
    ccIds.size ? db.cuentaContable.findMany({ where: { id: { in: [...ccIds] } } }) : [],
    cliIds.size ? db.cliente.findMany({ where: { id: { in: [...cliIds] } } }) : [],
  ]);
  return {
    cuentas: new Map(cuentas.map((c) => [c.id, `${c.cuentaBancaria.banco} ${c.cuentaBancaria.numero} ${c.moneda}`])),
    contables: new Map(contables.map((c) => [c.id, `${c.codigo} · ${c.descripcion}`])),
    clientes: new Map(clientes.map((c) => [c.id, c.nombre])),
  };
}

function mostrar(campo: string, v: unknown, n: Nombres, moneda: "ARS" | "USD"): string {
  if (v === null || v === undefined || v === "") return "—";
  if (campo === "cuentaMonedaId") return n.cuentas.get(v as number) ?? `#${v}`;
  if (campo === "cuentaContableId") return n.contables.get(v as number) ?? `#${v}`;
  if (campo === "clienteId") return n.clientes.get(v as number) ?? `#${v}`;
  if (campo === "importe") return fmtImporte(String(v), moneda);
  if (campo === "medioPago") return MEDIO_LABEL[v as keyof typeof MEDIO_LABEL] ?? String(v);
  if (campo === "chequeEstado") return CHEQUE_ESTADO_LABEL[v as keyof typeof CHEQUE_ESTADO_LABEL] ?? String(v);
  if (campo === "chequeTipo") return CHEQUE_LABEL[v as keyof typeof CHEQUE_LABEL] ?? String(v);
  if (campo === "tipo") return TIPO_LABEL[v as keyof typeof TIPO_LABEL] ?? String(v);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtFecha(new Date(v));
  return String(v);
}
