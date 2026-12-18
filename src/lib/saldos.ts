import "server-only";
import { db } from "@/lib/db";
import { cuentasMonedaPermitidas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";
import { hoyISO } from "@/lib/movimientos/labels";
import { Prisma } from "@/generated/prisma/client";

/*
 * Motor de saldos. Todas las sumas se hacen en PostgreSQL (numeric exacto).
 *
 * "Fecha de impacto" de un movimiento en el banco:
 *   - cheque → fecha de pago efectiva
 *   - resto  → fecha del movimiento
 * El saldo inicial ya incluye todo lo impactado hasta su fecha: el componente
 * "real" solo suma impactos desde esa fecha. Lo no impactado (cheques en
 * cartera, pendientes, futuros) se proyecta sin importar la fecha.
 *
 * Componentes para una cuenta y una fecha X (R = min(X, hoy)):
 *   real        aprobados ya impactados hasta R (cheques: solo imputados)
 *   futuros     aprobados no-cheque con fecha en (R, X]
 *   cheques     aprobados cheque aún no impactados con efectiva ≤ X
 *   pendientes  pendientes de control con impacto ≤ X
 *   cuotas      cuotas de compromisos por impactar con fecha ≤ X
 * Saldo real a X = inicial + real.  Proyectado = real + el resto.
 * Si X es pasado solo tiene sentido el real (histórico).
 */

const D = (v: Prisma.Decimal | string | number | null | undefined) => new Prisma.Decimal(v ?? 0);

export type Componentes = {
  inicial: Prisma.Decimal;
  real: Prisma.Decimal;
  futuros: Prisma.Decimal;
  cheques: Prisma.Decimal;
  pendientes: Prisma.Decimal;
  cuotas: Prisma.Decimal;
};

export type SaldoCuenta = Componentes & {
  cuentaMonedaId: number;
  moneda: "ARS" | "USD";
  sociedadId: number;
  sociedad: string;
  cuenta: string; // "Banco 123-4"
  saldoReal: Prisma.Decimal; // inicial + real
  proyectado: Prisma.Decimal; // saldoReal + futuros + cheques + pendientes + cuotas
};

export function fechaISO(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function hoyDate() {
  return new Date(`${hoyISO()}T00:00:00Z`);
}

/** Saldos por cuenta-moneda a la fecha X, para las cuentas a las que accede el usuario. */
export async function saldosA(user: SessionUser, x: Date, filtro?: { cuentaMonedaId?: number; sociedadId?: number }) {
  const permitidas = await cuentasMonedaPermitidas(user);
  const cuentas = await db.cuentaMoneda.findMany({
    where: {
      ...(permitidas ? { id: { in: permitidas } } : {}),
      ...(filtro?.cuentaMonedaId ? { id: filtro.cuentaMonedaId } : {}),
      ...(filtro?.sociedadId ? { cuentaBancaria: { sociedadId: filtro.sociedadId } } : {}),
    },
    include: { cuentaBancaria: { include: { sociedad: true } } },
    orderBy: [{ cuentaBancaria: { sociedad: { nombre: "asc" } } }, { cuentaBancaria: { banco: "asc" } }, { moneda: "asc" }],
  });
  if (cuentas.length === 0) return [];

  const ids = cuentas.map((c) => c.id);
  const hoy = hoyDate();
  const r = x < hoy ? x : hoy;
  const futuro = x > hoy;

  const [movs, cuotas] = await Promise.all([
    db.$queryRaw<{ id: number; real: string | null; futuros: string | null; cheques: string | null; pendientes: string | null }[]>`
      WITH m AS (
        SELECT m.cuenta_moneda_id AS id,
               m.estado_control, m.medio_pago, m.cheque_estado, m.fecha, m.fecha_pago_efectiva,
               CASE WHEN m.medio_pago = 'CHEQUE' THEN m.fecha_pago_efectiva ELSE m.fecha END AS impacto,
               CASE WHEN m.tipo = 'INGRESO' THEN m.importe ELSE -m.importe END AS signo,
               cm.fecha_saldo_inicial AS fi
        FROM movimientos m
        JOIN cuentas_moneda cm ON cm.id = m.cuenta_moneda_id
        WHERE m.cuenta_moneda_id = ANY(${ids}::int[])
          AND m.estado_control <> 'RECHAZADO'
          AND m.cheque_estado IS DISTINCT FROM 'RECHAZADO'
      )
      SELECT id,
        SUM(signo) FILTER (WHERE estado_control = 'APROBADO' AND impacto <= ${r}::date AND impacto >= fi
                             AND (medio_pago <> 'CHEQUE' OR cheque_estado = 'IMPUTADO'))::text AS real,
        SUM(signo) FILTER (WHERE estado_control = 'APROBADO' AND medio_pago <> 'CHEQUE'
                             AND impacto > ${r}::date AND impacto <= ${x}::date)::text AS futuros,
        SUM(signo) FILTER (WHERE estado_control = 'APROBADO' AND medio_pago = 'CHEQUE'
                             AND (cheque_estado = 'PENDIENTE' OR impacto > ${r}::date) AND impacto <= ${x}::date)::text AS cheques,
        SUM(signo) FILTER (WHERE estado_control = 'PENDIENTE' AND impacto <= ${x}::date)::text AS pendientes
      FROM m GROUP BY id`,
    futuro
      ? db.$queryRaw<{ id: number; cuotas: string | null }[]>`
          SELECT c.cuenta_moneda_id AS id,
                 SUM(CASE WHEN c.tipo_movimiento = 'INGRESO' THEN q.importe ELSE -q.importe END)::text AS cuotas
          FROM cuotas q
          JOIN compromisos c ON c.id = q.compromiso_id
          LEFT JOIN movimientos mv ON mv.id = q.movimiento_id
          WHERE c.cuenta_moneda_id = ANY(${ids}::int[])
            AND c.estado <> 'CANCELADO'
            AND q.fecha <= ${x}::date
            AND (q.estado = 'PROYECTADA' OR (q.estado = 'PAGADA' AND (mv.estado_control = 'RECHAZADO' OR mv.cheque_estado = 'RECHAZADO')))
          GROUP BY c.cuenta_moneda_id`
      : Promise.resolve([]),
  ]);

  const porId = new Map(movs.map((m) => [m.id, m]));
  const cuotasPorId = new Map(cuotas.map((c) => [c.id, c.cuotas]));

  return cuentas.map<SaldoCuenta>((c) => {
    const m = porId.get(c.id);
    // Si la fecha del saldo inicial es posterior a X, la cuenta "no existía" todavía.
    const inicial = c.fechaSaldoInicial <= x ? D(c.saldoInicial) : D(0);
    const real = D(m?.real);
    const comp = {
      inicial,
      real,
      futuros: futuro ? D(m?.futuros) : D(0),
      cheques: futuro ? D(m?.cheques) : D(0),
      pendientes: futuro ? D(m?.pendientes) : D(0),
      cuotas: D(cuotasPorId.get(c.id)),
    };
    const saldoReal = inicial.plus(real);
    return {
      ...comp,
      cuentaMonedaId: c.id,
      moneda: c.moneda,
      sociedadId: c.cuentaBancaria.sociedadId,
      sociedad: c.cuentaBancaria.sociedad.nombre,
      cuenta: `${c.cuentaBancaria.banco} ${c.cuentaBancaria.numero}`,
      saldoReal,
      proyectado: saldoReal.plus(comp.futuros).plus(comp.cheques).plus(comp.pendientes).plus(comp.cuotas),
    };
  });
}

/** Suma saldos por sociedad y moneda. */
export function agruparPorSociedad(saldos: SaldoCuenta[]) {
  const map = new Map<string, { sociedadId: number; sociedad: string; moneda: "ARS" | "USD"; cuentas: SaldoCuenta[]; saldoReal: Prisma.Decimal; proyectado: Prisma.Decimal; pendientes: Prisma.Decimal }>();
  for (const s of saldos) {
    const k = `${s.sociedadId}-${s.moneda}`;
    const g = map.get(k) ?? { sociedadId: s.sociedadId, sociedad: s.sociedad, moneda: s.moneda, cuentas: [], saldoReal: D(0), proyectado: D(0), pendientes: D(0) };
    g.cuentas.push(s);
    g.saldoReal = g.saldoReal.plus(s.saldoReal);
    g.proyectado = g.proyectado.plus(s.proyectado);
    g.pendientes = g.pendientes.plus(s.pendientes);
    map.set(k, g);
  }
  return [...map.values()];
}

export type ItemProyectado = {
  fecha: Date;
  origen: "movimiento" | "cheque" | "pendiente" | "cuota";
  detalle: string;
  importe: Prisma.Decimal; // con signo
  href: string;
};

/** Detalle de lo que impacta entre hoy y X en una cuenta (para explicar el proyectado). */
export async function itemsProyectados(user: SessionUser, cuentaMonedaId: number, x: Date): Promise<ItemProyectado[]> {
  const permitidas = await cuentasMonedaPermitidas(user);
  if (permitidas && !permitidas.includes(cuentaMonedaId)) return [];
  const hoy = hoyDate();
  if (x <= hoy) return [];

  const [movs, cuotas] = await Promise.all([
    db.movimiento.findMany({
      where: {
        cuentaMonedaId,
        estadoControl: { not: "RECHAZADO" },
        OR: [
          // aprobados no-cheque futuros
          { estadoControl: "APROBADO", medioPago: { not: "CHEQUE" }, fecha: { gt: hoy, lte: x } },
          // cheques aprobados sin impactar
          { estadoControl: "APROBADO", medioPago: "CHEQUE", chequeEstado: { not: "RECHAZADO" }, fechaPagoEfectiva: { lte: x }, OR: [{ chequeEstado: "PENDIENTE" }, { fechaPagoEfectiva: { gt: hoy } }] },
          // pendientes de control
          { estadoControl: "PENDIENTE", medioPago: { not: "CHEQUE" }, fecha: { lte: x } },
          { estadoControl: "PENDIENTE", medioPago: "CHEQUE", chequeEstado: { not: "RECHAZADO" }, fechaPagoEfectiva: { lte: x } },
        ],
      },
    }),
    db.cuota.findMany({
      where: {
        fecha: { lte: x },
        compromiso: { cuentaMonedaId, estado: { not: "CANCELADO" } },
        OR: [{ estado: "PROYECTADA" }, { estado: "PAGADA", movimiento: { estadoControl: "RECHAZADO" } }, { estado: "PAGADA", movimiento: { chequeEstado: "RECHAZADO" } }],
      },
      include: { compromiso: true },
    }),
  ]);

  const items: ItemProyectado[] = [
    ...movs.map((m) => {
      const signo = m.tipo === "INGRESO" ? D(m.importe) : D(m.importe).neg();
      const esCheque = m.medioPago === "CHEQUE";
      return {
        fecha: (esCheque ? m.fechaPagoEfectiva : m.fecha)!,
        origen: m.estadoControl === "PENDIENTE" ? ("pendiente" as const) : esCheque ? ("cheque" as const) : ("movimiento" as const),
        detalle: esCheque ? `${m.detalle} (cheque N° ${m.numeroCheque})` : m.detalle,
        importe: signo,
        href: `/movimientos/${m.id}`,
      };
    }),
    ...cuotas.map((q) => ({
      fecha: q.fecha,
      origen: "cuota" as const,
      detalle: `${q.compromiso.descripcion} — cuota ${q.numero}/${q.compromiso.cantidadCuotas}`,
      importe: q.compromiso.tipoMovimiento === "INGRESO" ? D(q.importe) : D(q.importe).neg(),
      href: `/compromisos/${q.compromisoId}`,
    })),
  ];
  return items.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
}

export type Comprometido = {
  sociedadId: number;
  sociedad: string;
  moneda: "ARS" | "USD";
  saldoHoy: Prisma.Decimal;
  egresos: { cheques: Prisma.Decimal; cuotas: Prisma.Decimal; futuros: Prisma.Decimal; pendientes: Prisma.Decimal; total: Prisma.Decimal };
  ingresos: Prisma.Decimal; // ingresos esperados en el mismo período (informativo)
};

/**
 * "Posiciones a la fecha X": egresos comprometidos (aún no
 * impactados) hasta X, por sociedad y moneda, junto al saldo real de hoy.
 */
export async function comprometidoA(user: SessionUser, x: Date): Promise<Comprometido[]> {
  const saldos = await saldosA(user, hoyDate());
  if (saldos.length === 0) return [];
  const ids = saldos.map((s) => s.cuentaMonedaId);
  const hoy = hoyDate();

  const [movs, cuotas] = await Promise.all([
    db.$queryRaw<{ id: number; cheques: string | null; futuros: string | null; pendientes: string | null; ingresos: string | null }[]>`
      WITH m AS (
        SELECT m.cuenta_moneda_id AS id, m.tipo, m.estado_control, m.medio_pago, m.cheque_estado, m.importe,
               CASE WHEN m.medio_pago = 'CHEQUE' THEN m.fecha_pago_efectiva ELSE m.fecha END AS impacto
        FROM movimientos m
        JOIN cuentas_moneda cm ON cm.id = m.cuenta_moneda_id
        WHERE m.cuenta_moneda_id = ANY(${ids}::int[]) AND m.estado_control <> 'RECHAZADO'
          AND m.cheque_estado IS DISTINCT FROM 'RECHAZADO'
          AND (CASE WHEN m.medio_pago = 'CHEQUE' THEN m.fecha_pago_efectiva ELSE m.fecha END) <= ${x}::date
      ),
      pend AS (
        SELECT *, (
          estado_control = 'PENDIENTE'
          OR (medio_pago = 'CHEQUE' AND (cheque_estado = 'PENDIENTE' OR impacto > ${hoy}::date))
          OR (medio_pago <> 'CHEQUE' AND impacto > ${hoy}::date)
        ) AS por_impactar FROM m
      )
      SELECT id,
        SUM(importe) FILTER (WHERE por_impactar AND tipo = 'EGRESO' AND estado_control = 'APROBADO' AND medio_pago = 'CHEQUE')::text AS cheques,
        SUM(importe) FILTER (WHERE por_impactar AND tipo = 'EGRESO' AND estado_control = 'APROBADO' AND medio_pago <> 'CHEQUE')::text AS futuros,
        SUM(importe) FILTER (WHERE por_impactar AND tipo = 'EGRESO' AND estado_control = 'PENDIENTE')::text AS pendientes,
        SUM(importe) FILTER (WHERE por_impactar AND tipo = 'INGRESO')::text AS ingresos
      FROM pend GROUP BY id`,
    db.$queryRaw<{ id: number; egresos: string | null; ingresos: string | null }[]>`
      SELECT c.cuenta_moneda_id AS id,
             SUM(q.importe) FILTER (WHERE c.tipo_movimiento = 'EGRESO')::text AS egresos,
             SUM(q.importe) FILTER (WHERE c.tipo_movimiento = 'INGRESO')::text AS ingresos
      FROM cuotas q
      JOIN compromisos c ON c.id = q.compromiso_id
      LEFT JOIN movimientos mv ON mv.id = q.movimiento_id
      WHERE c.cuenta_moneda_id = ANY(${ids}::int[]) AND c.estado <> 'CANCELADO' AND q.fecha <= ${x}::date
        AND (q.estado = 'PROYECTADA' OR (q.estado = 'PAGADA' AND (mv.estado_control = 'RECHAZADO' OR mv.cheque_estado = 'RECHAZADO')))
      GROUP BY c.cuenta_moneda_id`,
  ]);

  const mPor = new Map(movs.map((m) => [m.id, m]));
  const cPor = new Map(cuotas.map((c) => [c.id, c]));
  const out = new Map<string, Comprometido>();
  for (const s of saldos) {
    const k = `${s.sociedadId}-${s.moneda}`;
    const g =
      out.get(k) ??
      {
        sociedadId: s.sociedadId,
        sociedad: s.sociedad,
        moneda: s.moneda,
        saldoHoy: D(0),
        egresos: { cheques: D(0), cuotas: D(0), futuros: D(0), pendientes: D(0), total: D(0) },
        ingresos: D(0),
      };
    const m = mPor.get(s.cuentaMonedaId);
    const c = cPor.get(s.cuentaMonedaId);
    g.saldoHoy = g.saldoHoy.plus(s.saldoReal);
    g.egresos.cheques = g.egresos.cheques.plus(D(m?.cheques));
    g.egresos.futuros = g.egresos.futuros.plus(D(m?.futuros));
    g.egresos.pendientes = g.egresos.pendientes.plus(D(m?.pendientes));
    g.egresos.cuotas = g.egresos.cuotas.plus(D(c?.egresos));
    g.ingresos = g.ingresos.plus(D(m?.ingresos)).plus(D(c?.ingresos));
    out.set(k, g);
  }
  for (const g of out.values()) {
    g.egresos.total = g.egresos.cheques.plus(g.egresos.cuotas).plus(g.egresos.futuros).plus(g.egresos.pendientes);
  }
  return [...out.values()].sort((a, b) => a.sociedad.localeCompare(b.sociedad) || a.moneda.localeCompare(b.moneda));
}

/** 31 de diciembre del año en curso (Argentina). */
export function finDeAnio() {
  return new Date(`${hoyISO().slice(0, 4)}-12-31T00:00:00Z`);
}
