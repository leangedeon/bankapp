import "server-only";
import { db } from "@/lib/db";
import type { ArbolAccesos } from "./accesos-picker";

/**
 * Árbol para el selector de accesos: monedas activas, más las inactivas que
 * el usuario ya tenga asignadas (para no perderlas al guardar sin querer).
 */
export async function arbolParaAccesos(asignadas: number[] = []): Promise<ArbolAccesos> {
  const visible = { OR: [{ activa: true }, { id: { in: asignadas } }] };
  const sociedades = await db.sociedad.findMany({
    where: { cuentasBancarias: { some: { monedas: { some: visible } } } },
    orderBy: { nombre: "asc" },
    include: {
      cuentasBancarias: {
        where: { monedas: { some: visible } },
        orderBy: [{ banco: "asc" }, { numero: "asc" }],
        include: { monedas: { where: visible, orderBy: { moneda: "asc" } } },
      },
    },
  });
  return sociedades.map((s) => ({
    id: s.id,
    nombre: s.activa ? s.nombre : `${s.nombre} (inactiva)`,
    cuentas: s.cuentasBancarias.map((c) => ({
      id: c.id,
      nombre: `${c.banco} · ${c.numero}${c.activa ? "" : " (inactiva)"}`,
      monedas: c.monedas.map((m) => ({ id: m.id, moneda: m.moneda })),
    })),
  }));
}
