import "server-only";
import { db } from "@/lib/db";
import { cuentasMonedaPermitidas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";
import { hoyDate } from "@/lib/saldos";

/*
 * Evolución diaria del saldo de las cuentas bancarias: real hasta hoy y
 * proyectado desde mañana.
 *
 * Saldo real de una cuenta-moneda al día D = saldo inicial + movimientos
 * aprobados ya impactados entre la fecha del saldo inicial y D (mismo criterio
 * que el saldo real de saldos.ts): fecha de impacto = fecha de pago efectiva
 * para cheques (solo imputados), fecha del movimiento para el resto. No cuentan
 * los rechazados en el control ni los cheques rechazados. Antes de la fecha del
 * saldo inicial la cuenta no existía: el valor es null.
 *
 * Saldo proyectado a un día futuro = saldo real de hoy + lo que falta impactar
 * hasta ese día (mismo criterio que saldosA en saldos.ts): movimientos
 * aprobados futuros, cheques en cartera, pendientes de control y cuotas de
 * compromisos. Lo que tiene fecha pasada y no impactó se aplica mañana, el
 * primer día proyectado.
 */

export type Agrupacion = "cuenta" | "sociedad" | "total";

export type Serie = {
  clave: string; // identidad estable (para el color)
  etiqueta: string;
  moneda: "ARS" | "USD";
  orden: number; // posición de la entidad en la lista completa (fija el color)
  valores: (number | null)[]; // un valor por día
};

export const MAX_DIAS = 1096; // 3 años
const DIA = 86_400_000;

export function diasEntre(desde: Date, hasta: Date) {
  const dias: Date[] = [];
  for (let t = desde.getTime(); t <= hasta.getTime(); t += DIA) dias.push(new Date(t));
  return dias;
}

export async function evolucionSaldos(
  user: SessionUser,
  opciones: { desde: Date; hasta: Date; sociedades: number[]; cuentas: number[]; agrupar: Agrupacion },
) {
  const permitidas = await cuentasMonedaPermitidas(user);
  // Todas las cuentas accesibles, en orden fijo: el color de cada entidad no cambia al filtrar.
  const todas = await db.cuentaMoneda.findMany({
    where: permitidas ? { id: { in: permitidas } } : {},
    include: { cuentaBancaria: { include: { sociedad: true } } },
    orderBy: [{ cuentaBancaria: { sociedad: { nombre: "asc" } } }, { cuentaBancaria: { banco: "asc" } }, { moneda: "asc" }, { id: "asc" }],
  });
  const elegidas = todas.filter(
    (c) =>
      (opciones.cuentas.length === 0 || opciones.cuentas.includes(c.id)) &&
      (opciones.sociedades.length === 0 || opciones.sociedades.includes(c.cuentaBancaria.sociedadId)),
  );
  const dias = diasEntre(opciones.desde, opciones.hasta);
  if (elegidas.length === 0) return { dias, series: [] as Serie[] };

  const ids = elegidas.map((c) => c.id);
  const hoy = hoyDate();
  const finReal = opciones.hasta < hoy ? opciones.hasta : hoy;
  const maniana = new Date(hoy.getTime() + DIA);
  const flujos = await db.$queryRaw<{ id: number; dia: Date; neto: string }[]>`
    WITH m AS (
      SELECT m.cuenta_moneda_id AS id,
             CASE WHEN m.medio_pago = 'CHEQUE' THEN m.fecha_pago_efectiva ELSE m.fecha END AS dia,
             CASE WHEN m.tipo = 'INGRESO' THEN m.importe ELSE -m.importe END AS signo,
             cm.fecha_saldo_inicial AS fi
      FROM movimientos m
      JOIN cuentas_moneda cm ON cm.id = m.cuenta_moneda_id
      WHERE m.cuenta_moneda_id = ANY(${ids}::int[])
        AND m.estado_control = 'APROBADO'
        AND (m.medio_pago <> 'CHEQUE' OR m.cheque_estado = 'IMPUTADO')
    )
    SELECT id, dia, SUM(signo)::text AS neto
    FROM m WHERE dia >= fi AND dia <= ${finReal}::date
    GROUP BY id, dia ORDER BY id, dia`;

  // Lo que falta impactar, desde mañana (el orden por día lo continúa al real).
  if (opciones.hasta > hoy) {
    const proyectados = await db.$queryRaw<{ id: number; dia: Date; neto: string }[]>`
      WITH p AS (
        SELECT m.cuenta_moneda_id AS id,
               CASE WHEN m.medio_pago = 'CHEQUE' THEN m.fecha_pago_efectiva ELSE m.fecha END AS dia,
               CASE WHEN m.tipo = 'INGRESO' THEN m.importe ELSE -m.importe END AS signo
        FROM movimientos m
        WHERE m.cuenta_moneda_id = ANY(${ids}::int[])
          AND m.estado_control <> 'RECHAZADO'
          AND m.cheque_estado IS DISTINCT FROM 'RECHAZADO'
          AND (m.estado_control = 'PENDIENTE'
               OR (m.medio_pago = 'CHEQUE' AND (m.cheque_estado = 'PENDIENTE' OR m.fecha_pago_efectiva > ${hoy}::date))
               OR (m.medio_pago <> 'CHEQUE' AND m.fecha > ${hoy}::date))
        UNION ALL
        SELECT c.cuenta_moneda_id, q.fecha,
               CASE WHEN c.tipo_movimiento = 'INGRESO' THEN q.importe ELSE -q.importe END
        FROM cuotas q
        JOIN compromisos c ON c.id = q.compromiso_id
        LEFT JOIN movimientos mv ON mv.id = q.movimiento_id
        WHERE c.cuenta_moneda_id = ANY(${ids}::int[])
          AND c.estado <> 'CANCELADO'
          AND (q.estado = 'PROYECTADA' OR (q.estado = 'PAGADA' AND (mv.estado_control = 'RECHAZADO' OR mv.cheque_estado = 'RECHAZADO')))
      )
      SELECT id, GREATEST(dia, ${maniana}::date) AS dia, SUM(signo)::text AS neto
      FROM p WHERE dia <= ${opciones.hasta}::date
      GROUP BY 1, 2 ORDER BY 1, 2`;
    flujos.push(...proyectados);
  }

  // Saldo diario de cada cuenta.
  const porCuenta = new Map<number, (number | null)[]>();
  for (const c of elegidas) {
    const movs = flujos.filter((f) => f.id === c.id);
    let saldo = Number(c.saldoInicial);
    let k = 0;
    porCuenta.set(
      c.id,
      dias.map((d) => {
        while (k < movs.length && movs[k].dia.getTime() <= d.getTime()) saldo += Number(movs[k++].neto);
        return d < c.fechaSaldoInicial ? null : Math.round(saldo * 100) / 100;
      }),
    );
  }

  // Agrupación: cada serie suma sus cuentas (null si ninguna existía ese día). Pesos y dólares nunca se suman.
  const grupos = new Map<string, { etiqueta: string; moneda: "ARS" | "USD"; orden: number; cuentas: number[] }>();
  const ordenSociedad = [...new Set(todas.map((c) => c.cuentaBancaria.sociedadId))];
  for (const c of elegidas) {
    const cb = c.cuentaBancaria;
    const [clave, etiqueta, orden] =
      opciones.agrupar === "cuenta"
        ? [`c${c.id}`, `${cb.sociedad.nombre} · ${cb.banco} ${cb.numero}`, todas.filter((x) => x.moneda === c.moneda).indexOf(c)]
        : opciones.agrupar === "sociedad"
          ? [`s${cb.sociedadId}-${c.moneda}`, cb.sociedad.nombre, ordenSociedad.indexOf(cb.sociedadId)]
          : [`t-${c.moneda}`, `Total ${c.moneda === "ARS" ? "pesos" : "dólares"}`, 0];
    const g = grupos.get(clave) ?? { etiqueta, moneda: c.moneda, orden, cuentas: [] };
    g.cuentas.push(c.id);
    grupos.set(clave, g);
  }
  const series: Serie[] = [...grupos.entries()].map(([clave, g]) => ({
    clave,
    etiqueta: g.etiqueta,
    moneda: g.moneda,
    orden: g.orden,
    valores: dias.map((_, i) => {
      const vs = g.cuentas.map((id) => porCuenta.get(id)![i]).filter((v): v is number => v !== null);
      return vs.length ? Math.round(vs.reduce((a, b) => a + b, 0) * 100) / 100 : null;
    }),
  }));
  return { dias, series };
}
