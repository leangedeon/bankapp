import Link from "next/link";
import { notFound } from "next/navigation";
import { FormMessage } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { ESTADO_COMPROMISO_LABEL, TIPO_COMPROMISO_LABEL } from "@/lib/compromisos/calendario";
import { whereCompromisoAcceso } from "@/lib/compromisos/service";
import { opcionesClientes } from "@/lib/clientes";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte, toInputDate, toInputImporte } from "@/lib/format";
import { hoyISO, MEDIO_LABEL } from "@/lib/movimientos/labels";
import { idParam } from "@/lib/zod-helpers";
import { opcionesFormulario } from "../../movimientos/opciones";
import { ActualizarImporteForm, CancelarCompromiso, DatosCompromisoForm } from "./acciones-compromiso";
import { CuotaFila, type CuotaVista } from "./cuota-fila";

export default async function CompromisoPage({ params, searchParams }: PageProps<"/compromisos/[id]">) {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.safeParse((await params).id);
  if (!id.success) notFound();
  const { creado } = await searchParams;

  const clientes = await opcionesClientes();
  const c = await db.compromiso.findFirst({
    where: { id: id.data, ...(await whereCompromisoAcceso(user)) },
    include: {
      cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: true } } } },
      cuentaContable: true,
      creadoPor: { select: { nombre: true } },
      cuotas: { orderBy: { numero: "asc" }, include: { movimiento: { select: { id: true, estadoControl: true } } } },
    },
  });
  if (!c) notFound();

  const moneda = c.cuentaMoneda.moneda;
  const cb = c.cuentaMoneda.cuentaBancaria;
  const hoy = new Date(`${hoyISO()}T00:00:00Z`);
  const activo = c.estado === "ACTIVO";
  const { contables } = await opcionesFormulario(user, c);

  const pagadas = c.cuotas.filter((q) => q.estado === "PAGADA");
  const proyectadas = c.cuotas.filter((q) => q.estado === "PROYECTADA");
  const totalPagado = pagadas.reduce((s, q) => s + Number(q.importe), 0);
  const resta = proyectadas.reduce((s, q) => s + Number(q.importe), 0);

  const cuotas: CuotaVista[] = c.cuotas.map((q) => ({
    id: q.id,
    numero: q.numero,
    fecha: toInputDate(q.fecha),
    fechaTexto: fmtFecha(q.fecha),
    fechaOriginalTexto: q.fecha.getTime() !== q.fechaOriginal.getTime() ? fmtFecha(q.fechaOriginal) : null,
    importe: toInputImporte(q.importe),
    importeTexto: fmtImporte(q.importe, moneda),
    importeOriginalTexto: !q.importe.equals(q.importeOriginal) ? fmtImporte(q.importeOriginal, moneda) : null,
    estado: q.estado,
    movimiento: q.movimiento ? { id: q.movimiento.id, estado: q.movimiento.estadoControl } : null,
    vencida: q.estado === "PROYECTADA" && q.fecha < hoy,
  }));

  return (
    <>
      <PageHeader
        titulo={c.descripcion}
        descripcion={
          <>
            <Link href="/compromisos" className="underline-offset-4 hover:underline">Préstamos y leasing</Link>
            {" · "}{TIPO_COMPROMISO_LABEL[c.tipo]} · {c.tipoMovimiento === "EGRESO" ? "Egreso" : "Ingreso"}
          </>
        }
      >
        <Badge variant="secondary">{ESTADO_COMPROMISO_LABEL[c.estado]}</Badge>
      </PageHeader>

      {creado === "1" && (
        <div className="mb-6 max-w-3xl">
          <FormMessage state={{ message: `Compromiso creado con ${c.cantidadCuotas} cuota(s).` }} />
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Cuenta", `${cb.sociedad.nombre} · ${cb.banco} ${cb.numero} · ${moneda}`],
          ["Cuenta contable / medio", `${c.cuentaContable.codigo} · ${MEDIO_LABEL[c.medioPago]}`],
          [c.tipoMovimiento === "EGRESO" ? "Pagado" : "Cobrado", `${fmtImporte(totalPagado, moneda)} · ${pagadas.length}/${c.cantidadCuotas} cuotas`],
          ["Resta (proyectado)", `${fmtImporte(resta, moneda)} · ${proyectadas.length} cuota(s)`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="mt-1 text-sm font-medium">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          <h2 className="mb-1 font-medium">Cuotas</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Las proyectadas cuentan para el saldo proyectado. Al registrar el pago se crea un movimiento que queda pendiente de control.
          </p>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">N°</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {cuotas.map((q) => (
                  <CuotaFila key={q.id} cuota={q} compromisoId={c.id} activo={activo} tipoMovimiento={c.tipoMovimiento} medioPago={c.medioPago} clientes={clientes} />
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        <aside className="grid content-start gap-6">
          {activo && proyectadas.length > 0 && (
            <div className="rounded-xl border p-4">
              <h2 className="mb-1 font-medium">Actualizar importe</h2>
              <p className="mb-3 text-xs text-muted-foreground">Cambia todas las cuotas proyectadas desde la que indiques (p.ej. por cambio de tasa).</p>
              <ActualizarImporteForm id={c.id} proximaCuota={proyectadas[0].numero} />
            </div>
          )}
          <div className="rounded-xl border p-4">
            <h2 className="mb-3 font-medium">Datos</h2>
            <DatosCompromisoForm
              compromiso={{ id: c.id, descripcion: c.descripcion, cuentaContableId: c.cuentaContableId, medioPago: c.medioPago as "DEBITO_AUTOMATICO", observaciones: c.observaciones }}
              contables={contables}
            />
            <p className="mt-3 text-xs text-muted-foreground">Cargado por {c.creadoPor.nombre}.</p>
          </div>
          {c.estado !== "CANCELADO" && proyectadas.length > 0 && (
            <div className="rounded-xl border border-red-500/30 p-4">
              <h2 className="mb-1 font-medium">Cancelación</h2>
              <p className="mb-3 text-xs text-muted-foreground">Para precancelaciones: anula las cuotas no pagadas.</p>
              <CancelarCompromiso id={c.id} />
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
