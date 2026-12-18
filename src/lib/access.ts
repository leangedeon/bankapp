import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Ids de cuenta-moneda a las que accede el usuario.
 * `null` = sin restricción (Administrador).
 *
 * Todo listado de datos operativos (movimientos, saldos, cheques…) debe
 * filtrar con esto.
 */
export async function cuentasMonedaPermitidas(user: SessionUser): Promise<number[] | null> {
  if (user.rol === "ADMINISTRADOR") return null;
  const accesos = await db.usuarioAcceso.findMany({
    where: { usuarioId: user.id },
    select: { cuentaMonedaId: true },
  });
  return accesos.map((a) => a.cuentaMonedaId);
}

export type OpcionCuenta = { id: number; label: string; sociedadId: number; sociedad: string; moneda: "ARS" | "USD"; activa: boolean };

/** Cuentas-moneda accesibles como lista plana para selects. */
export async function opcionesCuentas(user: SessionUser): Promise<OpcionCuenta[]> {
  const arbol = await arbolEstructura(await cuentasMonedaPermitidas(user));
  return arbol.flatMap((s) =>
    s.cuentasBancarias.flatMap((c) =>
      c.monedas.map((m) => ({
        id: m.id,
        label: `${s.nombre} · ${c.banco} ${c.numero} · ${m.moneda}`,
        sociedadId: s.id,
        sociedad: s.nombre,
        moneda: m.moneda,
        activa: s.activa && c.activa && m.activa,
      })),
    ),
  );
}

/** Árbol sociedad → cuenta → moneda, opcionalmente filtrado por acceso. */
export async function arbolEstructura(permitidas: number[] | null, soloActivas = false) {
  const filtroMoneda = {
    ...(permitidas ? { id: { in: permitidas } } : {}),
    ...(soloActivas ? { activa: true } : {}),
  };
  return db.sociedad.findMany({
    where: {
      ...(soloActivas ? { activa: true } : {}),
      ...(permitidas ? { cuentasBancarias: { some: { monedas: { some: filtroMoneda } } } } : {}),
    },
    orderBy: { nombre: "asc" },
    include: {
      cuentasBancarias: {
        where: {
          ...(soloActivas ? { activa: true } : {}),
          ...(permitidas ? { monedas: { some: filtroMoneda } } : {}),
        },
        orderBy: [{ banco: "asc" }, { numero: "asc" }],
        include: { monedas: { where: filtroMoneda, orderBy: { moneda: "asc" } } },
      },
    },
  });
}
