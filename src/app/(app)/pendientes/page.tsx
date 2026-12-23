import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { CHEQUE_LABEL, MEDIO_LABEL, nombreDia, textoCliente } from "@/lib/movimientos/labels";
import { whereAcceso } from "@/lib/movimientos/service";
import { PendientesTabla, type FilaPendiente } from "./pendientes-tabla";

export default async function PendientesPage() {
  const user = await requirePermiso("pendientes.validar");
  const movs = await db.movimiento.findMany({
    where: { estadoControl: "PENDIENTE", ...(await whereAcceso(user)) },
    orderBy: [{ fecha: "asc" }, { id: "asc" }],
    include: {
      cuentaMoneda: { include: { cuentaBancaria: { include: { sociedad: { select: { nombre: true } } } } } },
      cuentaContable: { select: { codigo: true, descripcion: true } },
      cliente: { select: { nombre: true } },
      creadoPor: { select: { nombre: true } },
    },
  });

  // Se serializa todo a texto: los Decimal no pueden pasar a componentes cliente.
  const filas: FilaPendiente[] = movs.map((m) => {
    const cb = m.cuentaMoneda.cuentaBancaria;
    const comprobante =
      m.tipo === "INGRESO"
        ? [textoCliente(m), m.numeroRecibo && `Recibo ${m.numeroRecibo}`].filter(Boolean).join(" · ")
        : m.numeroOrdenPago
          ? `OP ${m.numeroOrdenPago}`
          : "";
    return {
      id: m.id,
      fecha: fmtFecha(m.fecha),
      dia: nombreDia(m.fecha),
      cuenta: `${cb.sociedad.nombre} · ${cb.banco} ${cb.numero}`,
      tipo: m.tipo,
      importe: `${m.tipo === "EGRESO" ? "−" : "+"}${fmtImporte(m.importe, m.cuentaMoneda.moneda)}`,
      detalle: m.detalle,
      medio:
        MEDIO_LABEL[m.medioPago] +
        (m.medioPago === "CHEQUE" ? ` ${m.chequeTipo ? CHEQUE_LABEL[m.chequeTipo].split(" ")[0].toLowerCase() : ""} N° ${m.numeroCheque} · pago ${fmtFecha(m.fechaPagoEfectiva)}` : ""),
      contable: `${m.cuentaContable.codigo} · ${m.cuentaContable.descripcion}`,
      comprobante,
      observaciones: m.observaciones,
      cargadoPor: m.creadoPor.nombre,
    };
  });

  return (
    <>
      <PageHeader
        titulo="Pendientes de control"
        descripcion="Revisá cada movimiento y aprobalo para que pase al maestro, o rechazalo indicando el motivo."
      />
      <PendientesTabla filas={filas} />
    </>
  );
}
