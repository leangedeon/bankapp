import "server-only";
import { db } from "@/lib/db";
import { opcionesCuentas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Opciones de los selects del formulario: solo cuentas activas y cuentas
 * contables activas, más las que ya tenga el movimiento que se edita.
 */
export async function opcionesFormulario(user: SessionUser, actual?: { cuentaMonedaId: number; cuentaContableId: number }) {
  const [cuentas, contables] = await Promise.all([
    opcionesCuentas(user),
    db.cuentaContable.findMany({
      where: { OR: [{ activa: true }, ...(actual ? [{ id: actual.cuentaContableId }] : [])] },
      orderBy: { codigo: "asc" },
    }),
  ]);
  return {
    cuentas: cuentas
      .filter((c) => c.activa || c.id === actual?.cuentaMonedaId)
      .map((c) => ({ id: c.id, label: c.activa ? c.label : `${c.label} (inactiva)`, moneda: c.moneda })),
    contables: contables.map((c) => ({ id: c.id, label: `${c.codigo} · ${c.descripcion}${c.activa ? "" : " (inactiva)"}` })),
  };
}
