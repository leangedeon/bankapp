import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Importe } from "@/components/movimientos";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { requirePermiso } from "@/lib/auth/guards";
import { INCLUIR_CHEQUE } from "@/lib/cheques";
import { db } from "@/lib/db";
import { fmtFecha, fmtFechaHora, toInputDate } from "@/lib/format";
import { ACCION_HISTORIAL_LABEL, CHEQUE_LABEL, ESTADO_LABEL, textoCliente } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import { contraparteDe, DATOS_SEGUIMIENTO } from "@/lib/seguimiento";
import { idParam } from "@/lib/zod-helpers";
import { CierreSeguimiento, NotaForm, SeguimientoForm } from "./formularios";

export default async function SeguimientoChequePage({ params }: PageProps<"/seguimiento-rechazados/[id]">) {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.safeParse((await params).id);
  if (!id.success) notFound();

  const m = await db.movimiento.findFirst({
    where: { id: id.data, medioPago: "CHEQUE", ...(await whereAcceso(user)) },
    include: {
      ...INCLUIR_CHEQUE,
      cuentaContable: true,
      creadoPor: { select: { nombre: true } },
      seguimiento: { include: { cerradoPor: { select: { nombre: true } } } },
      notasCheque: { orderBy: [{ fecha: "desc" }, { id: "desc" }], include: { usuario: { select: { nombre: true } } } },
      historial: { orderBy: { fecha: "asc" }, include: { usuario: { select: { nombre: true } } } },
    },
  });
  if (!m) notFound();
  if (m.chequeEstado !== "RECHAZADO") redirect(`/movimientos/${m.id}`); // se deshizo el rechazo

  const s = m.seguimiento;
  const recibido = m.tipo === "INGRESO";
  const cb = m.cuentaMoneda.cuentaBancaria;
  const moneda = m.cuentaMoneda.moneda;
  const contraparte = await contraparteDe(user, m);

  const cheque: [string, React.ReactNode][] = [
    ["N° de cheque", m.numeroCheque],
    ["Tipo", `${recibido ? "Recibido" : "Emitido"}${m.chequeTipo ? ` · ${CHEQUE_LABEL[m.chequeTipo]}` : ""}`],
    ["Importe", <Importe key="i" tipo={m.tipo} importe={m.importe} moneda={moneda} className="font-medium" />],
    ["Cuenta", `${cb.sociedad.nombre} · ${cb.banco} ${cb.numero} · ${moneda}`],
    ["Fecha del movimiento", fmtFecha(m.fecha)],
    ["Fecha de pago original", fmtFecha(m.fechaPagoOriginal)],
    ["Fecha de pago efectiva", fmtFecha(m.fechaPagoEfectiva)],
    ["Rechazado el", fmtFecha(m.chequeRechazadoEn)],
    ["Motivo del rechazo", m.chequeMotivo],
    ...((recibido ? [["Lo recibimos de", textoCliente(m) ?? "—"], ["N° de recibo", m.numeroRecibo ?? "Sin cargar"]] : [["Orden de pago del movimiento", m.numeroOrdenPago ?? "—"]]) as [string, React.ReactNode][]),
    ["Cuenta contable", `${m.cuentaContable.codigo} · ${m.cuentaContable.descripcion}`],
    ["Control", ESTADO_LABEL[m.estadoControl]],
    ["Cargado por", `${m.creadoPor.nombre} · ${fmtFechaHora(m.creadoEn)}`],
  ];
  if (m.detalleExtracto) cheque.push(["Detalle en el extracto", m.detalleExtracto]);
  if (m.observaciones) cheque.push(["Observaciones", <span key="o" className="whitespace-pre-wrap">{m.observaciones}</span>]);

  return (
    <>
      <PageHeader
        titulo={`Cheque rechazado N° ${m.numeroCheque}`}
        descripcion={
          <>
            <Link href="/seguimiento-rechazados" className="underline-offset-4 hover:underline">Seguimiento de Cheques Rechazados</Link>
            {" · "}{m.detalle}
          </>
        }
      >
        <Badge
          variant="secondary"
          className={s?.cerrado ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : "bg-amber-500/15 text-amber-800 dark:text-amber-300"}
        >
          {s?.cerrado ? "Seguimiento cerrado" : "Seguimiento abierto"}
        </Badge>
      </PageHeader>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-8">
          <section className="rounded-xl border p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-medium">Seguimiento</h2>
                {s?.cerrado && (
                  <p className="text-sm text-muted-foreground">
                    Cerrado{s.cerradoPor ? ` por ${s.cerradoPor.nombre}` : ""} · {fmtFechaHora(s.cerradoEn)}. Para modificarlo, reabrilo.
                  </p>
                )}
              </div>
              <div className="print:hidden"><CierreSeguimiento key={String(s?.cerrado)} id={m.id} cerrado={!!s?.cerrado} /></div>
            </div>
            {s?.cerrado ? (
              <Datos
                datos={[
                  ...DATOS_SEGUIMIENTO.map(([campo, etiqueta]): [string, React.ReactNode] => {
                    const v = s[campo];
                    return [etiqueta, v instanceof Date ? fmtFecha(v) : (v ?? "—")];
                  }),
                  ["A quién se lo entregamos", s.entregadoA ?? "—"],
                  ["Cuándo se entregó", fmtFecha(s.fechaEntrega)],
                ]}
              />
            ) : (
              <SeguimientoForm
                id={m.id}
                recibido={recibido}
                datos={{
                  entregadoA: s?.entregadoA ?? "",
                  fechaEntrega: toInputDate(s?.fechaEntrega),
                  notaDebitoNumero: s?.notaDebitoNumero ?? "",
                  notaDebitoFecha: toInputDate(s?.notaDebitoFecha),
                  fechaPagoProveedor: toInputDate(s?.fechaPagoProveedor),
                  numeroOrdenPago: s?.numeroOrdenPago ?? "",
                  fechaCobro: toInputDate(s?.fechaCobro),
                  fechaDevolucion: toInputDate(s?.fechaDevolucion),
                }}
              />
            )}
          </section>

          <section className="rounded-xl border p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-medium">Datos del cheque</h2>
              <Link href={`/movimientos/${m.id}`} className="text-sm underline underline-offset-4">Ver movimiento #{m.id}</Link>
            </div>
            <Datos datos={cheque} />
          </section>

          <section className="rounded-xl border p-5">
            <h2 className="font-medium">{recibido ? "Cuándo lo utilizamos y a quién se lo entregamos" : "De dónde salió"}</h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              Movimientos en sentido contrario con el mismo N° de cheque e importe.
            </p>
            {contraparte.length === 0 ? (
              <p className="text-sm">
                No hay ninguno en el maestro.{s?.entregadoA ? ` Según el seguimiento, se entregó a ${s.entregadoA}${s.fechaEntrega ? ` el ${fmtFecha(s.fechaEntrega)}` : ""}.` : " Si se entregó a alguien, anotalo en el seguimiento."}
              </p>
            ) : (
              <ul className="grid gap-3">
                {contraparte.map((c) => (
                  <li key={c.id} className="rounded-lg border p-3 text-sm">
                    <Link href={`/movimientos/${c.id}`} className="font-medium underline underline-offset-4">#{c.id} · {c.detalle}</Link>
                    <p className="text-muted-foreground">
                      {fmtFecha(c.fecha)} · {c.cuentaMoneda.cuentaBancaria.sociedad.nombre}
                      {c.numeroOrdenPago && ` · Orden de pago ${c.numeroOrdenPago}`}
                      {textoCliente(c) && ` · ${textoCliente(c)}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-8">
          <section>
            <h2 className="mb-3 font-medium">Notas</h2>
            <div className="print:hidden"><NotaForm id={m.id} /></div>
            <ul className="mt-4 grid gap-3">
              {m.notasCheque.length === 0 && <li className="text-sm text-muted-foreground">Todavía no hay notas.</li>}
              {m.notasCheque.map((n) => (
                <li key={n.id} className="rounded-lg border p-3 text-sm">
                  <p className="text-xs text-muted-foreground">{n.usuario.nombre} · {fmtFechaHora(n.fecha)}</p>
                  <p className="mt-1 whitespace-pre-wrap">{n.texto}</p>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-3 font-medium">Recorrido del cheque</h2>
            <ol className="grid gap-3 text-sm">
              {m.historial.map((h) => (
                <li key={String(h.id)}>
                  <p className="font-medium">{ACCION_HISTORIAL_LABEL[h.accion]}</p>
                  <p className="text-xs text-muted-foreground">{h.usuario.nombre} · {fmtFechaHora(h.fecha)}</p>
                  {h.comentario && <p>{h.comentario}</p>}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}

function Datos({ datos }: { datos: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {datos.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
