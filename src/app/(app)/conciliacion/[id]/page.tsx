import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { FormMessage } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { EstadoBadge, Importe } from "@/components/movimientos";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { validarSeccion } from "@/lib/extractos/parser";
import { candidatosEnMemoria, duplicadasDe, faltantesEnExtracto, medioSugerido, whereExtractoAcceso } from "@/lib/extractos/service";
import { fmtFecha, fmtFechaHora, fmtImporte, toInputDate } from "@/lib/format";
import { MEDIO_LABEL, MEDIOS_SIN_COMPROBANTE, nombreDia, type MedioPago } from "@/lib/movimientos/labels";
import { cuotasParaLinea, cuotasProyectadasDeCuenta } from "@/lib/compromisos/service";
import { cn } from "@/lib/utils";
import { idParam } from "@/lib/zod-helpers";
import { opcionesFormulario } from "../../movimientos/opciones";
import { ConciliarAutomatico, EliminarExtracto } from "./acciones-extracto";
import type { EstadoImport, LineaVista } from "./linea-fila";
import { LineasLista } from "./lineas-lista";

const VISTAS = { pendientes: "Pendientes", conciliadas: "Conciliadas", ignoradas: "Ignoradas", todas: "Todas", faltantes: "En el maestro y no en el extracto" } as const;
type Vista = keyof typeof VISTAS;
const DIA = 86_400_000;

const faltaRecibo = (m: { tipo: string; medioPago: MedioPago; numeroRecibo: string | null }) =>
  m.tipo === "INGRESO" && !m.numeroRecibo && !MEDIOS_SIN_COMPROBANTE.includes(m.medioPago);

const aEditable = (s: string) => {
  const neg = s.startsWith("-");
  const [e, d] = s.replace("-", "").split(".");
  return `${neg ? "-" : ""}${e.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${d}`;
};

export default async function ExtractoPage({ params, searchParams }: PageProps<"/conciliacion/[id]">) {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.safeParse((await params).id);
  if (!id.success) notFound();
  const sp = await searchParams;

  const e = await db.extracto.findFirst({
    where: { id: id.data, ...(await whereExtractoAcceso(user)) },
    omit: { archivo: true },
    include: {
      cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: true } } } },
      creadoPor: { select: { nombre: true } },
      confirmadoPor: { select: { nombre: true } },
      lineas: { orderBy: { orden: "asc" }, include: {
          movimiento: {
            select: {
              id: true,
              detalle: true,
              tipo: true,
              medioPago: true,
              numeroRecibo: true,
              estadoControl: true,
              cuota: { select: { id: true, numero: true, compromiso: { select: { id: true, descripcion: true, cantidadCuotas: true } } } },
            },
          },
        },
      },
    },
  });
  if (!e) notFound();

  const revision = e.estado === "REVISION";
  const vistaPedida = typeof sp.vista === "string" && sp.vista in VISTAS ? (sp.vista as Vista) : null;
  const vista: Vista = vistaPedida ?? (revision ? "todas" : "pendientes");
  const moneda = e.cuentaMoneda.moneda;
  const cb = e.cuentaMoneda.cuentaBancaria;

  const validacion = validarSeccion({
    saldoInicial: e.saldoInicial?.toFixed(2) ?? null,
    saldoFinal: e.saldoFinal?.toFixed(2) ?? null,
    lineas: e.lineas.map((l) => ({ importe: l.importe.toFixed(2), saldo: l.saldo?.toFixed(2) ?? null })),
  });
  const conError = new Set(validacion.lineasConError);

  // Candidatos: se cargan una vez los movimientos sin conciliar de la cuenta cerca del período.
  const pendientes = e.lineas.filter((l) => !l.movimientoId && !l.ignorada);
  const pool =
    !revision && pendientes.length && e.desde && e.hasta
      ? await db.movimiento.findMany({
          where: {
            cuentaMonedaId: e.cuentaMonedaId,
            estadoControl: { not: "RECHAZADO" },
            lineaExtracto: null,
            OR: [
              { fecha: { gte: new Date(e.desde.getTime() - 40 * DIA), lte: new Date(e.hasta.getTime() + 10 * DIA) } },
              { fechaPagoOriginal: { gte: new Date(e.desde.getTime() - 40 * DIA), lte: new Date(e.hasta.getTime() + 10 * DIA) } },
            ],
          },
        })
      : [];
  const poolPorId = new Map(pool.map((m) => [m.id, m]));
  // Cuotas de préstamos/leasing todavía sin pagar de esta cuenta: una línea puede ser su débito.
  // Pagos de cuota hechos vinculando un movimiento existente (los únicos que se pueden desvincular).
  const movsConCuota = e.lineas.flatMap((l) => (l.movimiento?.cuota ? [l.movimiento.id] : []));
  const vinculadas = new Set(
    movsConCuota.length
      ? (await db.auditLog.findMany({ where: { accion: "cuota.vincular" }, select: { detalle: true } }))
          .map((a) => Number((a.detalle as { movimientoId?: number } | null)?.movimientoId))
          .filter((id) => movsConCuota.includes(id))
      : [],
  );
  const cuotasPool = !revision && e.desde && e.hasta ? await cuotasProyectadasDeCuenta(user, e.cuentaMonedaId, e.desde, e.hasta) : [];
  const { contables, clientes } = await opcionesFormulario(user);
  const faltantes = !revision ? await faltantesEnExtracto(e) : [];
  const duplicadas = await duplicadasDe(e.id);

  const lineas: LineaVista[] = e.lineas.map((l, i) => {
    const pendiente = !l.movimientoId && !l.ignorada;
    const candidatos = !revision && pendiente ? candidatosEnMemoria(l, pool, new Set()) : [];
    // Cuotas posibles: en las pendientes (para registrar el pago) y en las conciliadas con un movimiento que no es pago de cuota.
    const cuotas = (pendiente || (l.movimiento && !l.movimiento.cuota)) && !l.ignorada ? cuotasParaLinea(l, cuotasPool) : [];
    // Estado de importación: solo para líneas que todavía hay que resolver.
    let estadoImport: EstadoImport | null = null;
    if (pendiente) {
      const otro = duplicadas.get(l.id);
      if (otro) estadoImport = { tipo: "duplicada", motivo: `Ya figura en el extracto #${otro} (misma fecha, importe y texto).` };
      else if (conError.has(i)) estadoImport = { tipo: "revisar", motivo: "El saldo de esta línea no cierra con la anterior: revisá la lectura." };
      else if (revision) estadoImport = { tipo: "ok", motivo: "Leída correctamente." };
      else if (candidatos.length === 0 && cuotas[0]?.exacto)
        estadoImport = { tipo: "revisar", motivo: `Puede ser el débito de la cuota ${cuotas[0].q.numero}/${cuotas[0].q.compromiso.cantidadCuotas} de "${cuotas[0].q.compromiso.descripcion}": registrá el pago desde acá.` };
      else if (candidatos.length === 0) estadoImport = { tipo: "revisar", motivo: "No hay un movimiento en el maestro que coincida: vinculalo a mano, crealo o ignorá la línea." };
      else if (candidatos.length === 1 || candidatos[0].puntaje - candidatos[1].puntaje >= 15)
        estadoImport = { tipo: "ok", motivo: `Coincide con el movimiento #${candidatos[0].movimientoId}.` };
      else estadoImport = { tipo: "revisar", motivo: `Hay ${candidatos.length} movimientos posibles: elegí el correcto.` };
    }
    return {
      id: l.id,
      orden: l.orden,
      fechaISO: toInputDate(l.fecha),
      fecha: fmtFecha(l.fecha),
      dia: nombreDia(l.fecha).slice(0, 3),
      referencia: l.referencia,
      concepto: l.concepto,
      detalle: l.detalle,
      importe: aEditable(l.importe.toFixed(2)),
      importeTexto: `${l.importe.isNegative() ? "" : "+"}${fmtImporte(l.importe, moneda)}`,
      positivo: !l.importe.isNegative(),
      saldo: l.saldo ? aEditable(l.saldo.toFixed(2)) : "",
      saldoTexto: l.saldo ? fmtImporte(l.saldo, moneda) : "—",
      saldoError: conError.has(i),
      editada: l.editada,
      ignorada: l.ignorada,
      nota: l.nota,
      movimiento: l.movimiento
        ? {
            id: l.movimiento.id,
            faltaRecibo: faltaRecibo(l.movimiento),
            recibo: l.movimiento.numeroRecibo,
            detalle: l.movimiento.detalle,
            estado: l.movimiento.estadoControl,
            cuota: l.movimiento.cuota
              ? {
                  id: l.movimiento.cuota.id,
                  compromisoId: l.movimiento.cuota.compromiso.id,
                  vinculada: vinculadas.has(l.movimiento.id),
                  texto: `Cuota ${l.movimiento.cuota.numero}/${l.movimiento.cuota.compromiso.cantidadCuotas} de "${l.movimiento.cuota.compromiso.descripcion}"`,
                }
              : null,
          }
        : null,
      cuotas: cuotas.map(({ q, exacto }) => ({
        id: q.id,
        compromisoId: q.compromiso.id,
        texto: `Cuota ${q.numero}/${q.compromiso.cantidadCuotas} de "${q.compromiso.descripcion}"`,
        fecha: fmtFecha(q.fecha),
        importe: fmtImporte(q.importe, moneda),
        exacto,
        comprobante: MEDIOS_SIN_COMPROBANTE.includes(q.compromiso.medioPago) ? null : q.compromiso.tipoMovimiento === "INGRESO" ? ("recibo" as const) : ("orden" as const),
      })),
      candidatos: candidatos.map((c) => {
        const m = poolPorId.get(c.movimientoId)!;
        return {
          id: m.id,
          faltaRecibo: faltaRecibo(m),
          detalle: m.detalle,
          fecha: fmtFecha(m.medioPago === "CHEQUE" ? m.fechaPagoEfectiva : m.fecha),
          estado: m.estadoControl,
          motivo: c.motivo.join(", "),
        };
      }),
      medioSugerido: medioSugerido(l.concepto),
      estadoImport,
    };
  })
    // Las eliminadas no se muestran (se cargan igual para validar la cadena de saldos).
    .filter((_, i) => !e.lineas[i].eliminada);
  const eliminadas = e.lineas.filter((l) => l.eliminada).length;

  const filtradas = lineas.filter((l) =>
    vista === "pendientes" ? !l.movimiento && !l.ignorada : vista === "conciliadas" ? !!l.movimiento : vista === "ignoradas" ? l.ignorada : true,
  );
  const cuenta = {
    pendientes: lineas.filter((l) => !l.movimiento && !l.ignorada).length,
    conciliadas: lineas.filter((l) => l.movimiento).length,
    ignoradas: lineas.filter((l) => l.ignorada).length,
    todas: lineas.length,
    faltantes: faltantes.length,
  };
  const otros = typeof sp.otros === "string" ? sp.otros.split(",").filter(Boolean) : [];

  return (
    <>
      <PageHeader
        titulo={`Extracto ${cb.banco} ${cb.numero} · ${moneda}`}
        descripcion={
          <>
            <Link href="/conciliacion" className="underline-offset-4 hover:underline">Conciliación</Link>
            {" · "}{cb.sociedad.nombre} · {fmtFecha(e.desde)} al {fmtFecha(e.hasta)}
          </>
        }
      >
        <a href={`/conciliacion/${e.id}/pdf`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
          <Download /> PDF original
        </a>
      </PageHeader>

      {otros.length > 0 && (
        <div className="mb-4 max-w-3xl">
          <FormMessage state={{ message: `El PDF tenía más de una moneda: también se creó ${otros.map((o) => `el extracto #${o}`).join(", ")}.` }} />
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border p-4">
          <p className="text-xs text-muted-foreground">Saldo inicial → final</p>
          <p className="mt-1 text-sm font-medium tabular-nums">
            {e.saldoInicial ? fmtImporte(e.saldoInicial, moneda) : "—"} → {e.saldoFinal ? fmtImporte(e.saldoFinal, moneda) : "—"}
          </p>
        </div>
        <div className={cn("rounded-xl border p-4", validacion.ok ? "border-emerald-500/40" : "border-red-500/40")}>
          <p className="text-xs text-muted-foreground">Validación de saldos</p>
          <p className={cn("mt-1 text-sm font-medium", validacion.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400")}>
            {validacion.ok ? "✓ " : "✗ "}{validacion.mensaje}
          </p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs text-muted-foreground">Líneas</p>
          <p className="mt-1 text-sm font-medium">
            {cuenta.todas} · {cuenta.conciliadas} conciliadas · {cuenta.ignoradas} ignoradas
            {eliminadas > 0 && ` · ${eliminadas} eliminada(s)`}
          </p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs text-muted-foreground">Estado</p>
          <p className="mt-1 text-sm font-medium">
            {revision ? (
              <Badge variant="secondary" className="bg-amber-500/15 text-amber-800 dark:text-amber-300">En revisión</Badge>
            ) : (
              <>Confirmado por {e.confirmadoPor?.nombre} · {fmtFechaHora(e.confirmadoEn)}</>
            )}
          </p>
        </div>
      </div>

      {Array.isArray(e.advertencias) && e.advertencias.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          <p className="font-medium">Advertencias de lectura</p>
          <ul className="mt-1 list-disc pl-5 text-xs">
            {(e.advertencias as string[]).map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-start gap-6 print:hidden">
        {revision ? (
          <div className="max-w-xl">
            <p className="mb-2 text-sm text-muted-foreground">
              Revisá las líneas leídas del PDF y elegí cuáles confirmar (las duplicadas de otro extracto vienen sin marcar). Si los saldos
              cierran, la lectura es correcta. Las líneas que no confirmes quedan ignoradas.
            </p>
          </div>
        ) : (
          cuenta.pendientes > 0 && <ConciliarAutomatico id={e.id} />
        )}
        {cuenta.conciliadas === 0 && (
          <div className="ml-auto">
            <EliminarExtracto id={e.id} />
          </div>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-1 border-b print:hidden">
        {(Object.keys(VISTAS) as Vista[])
          .filter((v) => !revision || v === "todas")
          .map((v) => (
            <Link
              key={v}
              href={`/conciliacion/${e.id}?vista=${v}`}
              className={cn("-mb-px border-b-2 px-3 py-2 text-sm", vista === v ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
            >
              {VISTAS[v]} <span className="text-xs text-muted-foreground">({cuenta[v]})</span>
            </Link>
          ))}
      </div>

      {vista === "faltantes" ? (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Movimientos de esta cuenta con fecha de impacto entre el {fmtFecha(e.desde)} y el {fmtFecha(e.hasta)} que no están conciliados con ninguna línea de extracto.
          </p>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Detalle</TableHead>
                  <TableHead>Medio</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {faltantes.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">Todos los movimientos del período figuran en el extracto.</TableCell>
                  </TableRow>
                )}
                {faltantes.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs"><Link href={`/movimientos/${m.id}`} className="underline underline-offset-4">{m.id}</Link></TableCell>
                    <TableCell className="whitespace-nowrap">{fmtFecha(m.medioPago === "CHEQUE" ? m.fechaPagoEfectiva : m.fecha)}</TableCell>
                    <TableCell>{m.detalle}</TableCell>
                    <TableCell className="text-xs">{MEDIO_LABEL[m.medioPago]}{m.numeroCheque ? ` N° ${m.numeroCheque}` : ""}</TableCell>
                    <TableCell className="text-right"><Importe tipo={m.tipo} importe={m.importe} moneda={moneda} /></TableCell>
                    <TableCell><EstadoBadge estado={m.estadoControl} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      ) : (
        <LineasLista key={vista} lineas={filtradas} extractoId={e.id} revision={revision} validacionOk={validacion.ok} contables={contables} clientes={clientes} />
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Importado por {e.creadoPor.nombre} · {fmtFechaHora(e.creadoEn)} · {e.archivoNombre}
      </p>
    </>
  );
}
