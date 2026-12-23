import "server-only";
import { cuentasMonedaPermitidas, opcionesCuentas } from "@/lib/access";
import { puede } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";
import { alertaCheque, DIAS_ALERTA, DIAS_PLAZO_CHEQUE, whereCartera } from "@/lib/cheques";
import { cuotasPorImpactar } from "@/lib/compromisos/service";
import { db } from "@/lib/db";
import { whereExtractoAcceso } from "@/lib/extractos/service";
import { whereAcceso } from "@/lib/movimientos/service";
import { hoyDate } from "@/lib/saldos";
import { Prisma } from "@/generated/prisma/client";

/** Días hacia adelante que muestra la agenda (además de hoy). */
export const DIAS_AGENDA = 7;
/** Los rechazados no se pueden descartar: pasado este plazo dejan de avisarse en Inicio. */
export const DIAS_RECHAZADOS = 30;

const DIA_MS = 86_400_000;

export type Aviso = { clave: string; texto: string; detalle: string; href: string; urgente: boolean };

export type ItemAgenda = {
  clave: string;
  fecha: Date;
  origen: "Cheque" | "Cuota" | "Movimiento";
  detalle: string;
  cuenta: string;
  moneda: "ARS" | "USD";
  tipo: "INGRESO" | "EGRESO";
  importe: Prisma.Decimal;
  sinControlar: boolean;
  href: string;
};

export type Total = { moneda: "ARS" | "USD"; pagar: Prisma.Decimal; cobrar: Prisma.Decimal };

const n = (cantidad: number, singular: string, plural: string) => `${cantidad} ${cantidad === 1 ? singular : plural}`;

/** false si el usuario todavía no tiene ninguna cuenta (o el sistema está vacío). */
export async function tieneCuentas(user: SessionUser) {
  const permitidas = await cuentasMonedaPermitidas(user);
  return permitidas ? permitidas.length > 0 : (await db.cuentaMoneda.count()) > 0;
}

/** Cosas para resolver, según los permisos y las cuentas del usuario. Solo devuelve las que tienen algo. */
export async function avisosInicio(user: SessionUser): Promise<Aviso[]> {
  const hoy = hoyDate();
  const gestiona = puede(user, "movimientos.gestionar");
  const acceso = await whereAcceso(user);
  const accesoExtracto = await whereExtractoAcceso(user);

  const [pendientes, rechazados, cheques, cuotas, enRevision, conLineas] = await Promise.all([
    puede(user, "pendientes.validar") ? db.movimiento.count({ where: { ...acceso, estadoControl: "PENDIENTE" } }) : 0,
    gestiona
      ? db.movimiento.findMany({
          where: { ...acceso, estadoControl: "RECHAZADO", controladoEn: { gte: new Date(Date.now() - DIAS_RECHAZADOS * DIA_MS) } },
          select: { id: true },
        })
      : [],
    gestiona ? db.movimiento.findMany({ where: await whereCartera(user), select: { tipo: true, fechaPagoOriginal: true } }) : [],
    gestiona ? cuotasPorImpactar(user, new Date(hoy.getTime() - DIA_MS)) : [],
    gestiona ? db.extracto.findMany({ where: { ...accesoExtracto, estado: "REVISION" }, select: { id: true } }) : [],
    gestiona
      ? db.extractoLinea.groupBy({
          by: ["extractoId"],
          where: { movimientoId: null, ignorada: false, eliminada: false, extracto: { ...accesoExtracto, estado: "CONFIRMADO" } },
          _count: true,
        })
      : [],
  ]);

  const avisos: Aviso[] = [];

  const chequesDe = (tipo: "INGRESO" | "EGRESO") => {
    const alertas = cheques.filter((c) => c.tipo === tipo).map((c) => alertaCheque(c.fechaPagoOriginal));
    const vencidos = alertas.filter((a) => a === "vencido").length;
    const porVencer = alertas.filter((a) => a === "por_vencer").length;
    if (!vencidos && !porVencer) return;
    const recibidos = tipo === "INGRESO";
    avisos.push({
      clave: `cheques-${tipo}`,
      texto: `Cheques ${recibidos ? "recibidos" : "emitidos"}: ${[vencidos && n(vencidos, "vencido", "vencidos"), porVencer && `${porVencer} por vencer`].filter(Boolean).join(" y ")}`,
      detalle: `Siguen en cartera. Vencen a los ${DIAS_PLAZO_CHEQUE} días de su fecha de pago${porVencer ? ` (por vencer: faltan ${DIAS_ALERTA * 24} hs o menos)` : ""}`,
      href: `/cheques?vista=${recibidos ? "recibidos" : "emitidos"}`,
      urgente: vencidos > 0,
    });
  };
  chequesDe("INGRESO");
  chequesDe("EGRESO");

  if (cuotas.length) {
    const ids = [...new Set(cuotas.map((q) => q.compromisoId))];
    avisos.push({
      clave: "cuotas",
      texto: n(cuotas.length, "cuota vencida sin pago registrado", "cuotas vencidas sin pago registrado"),
      detalle: ids.length === 1 ? cuotas[0].compromiso.descripcion : `De ${ids.length} préstamos, leasing u otros compromisos`,
      href: ids.length === 1 ? `/compromisos/${ids[0]}` : "/compromisos",
      urgente: true,
    });
  }
  if (pendientes) {
    avisos.push({
      clave: "pendientes",
      texto: n(pendientes, "movimiento pendiente de control", "movimientos pendientes de control"),
      detalle: "Para aprobar o rechazar",
      href: "/pendientes",
      urgente: false,
    });
  }
  if (rechazados.length) {
    avisos.push({
      clave: "rechazados",
      texto: n(rechazados.length, "movimiento rechazado", "movimientos rechazados"),
      detalle: `Para corregir y reenviar (últimos ${DIAS_RECHAZADOS} días)`,
      href: rechazados.length === 1 ? `/movimientos/${rechazados[0].id}` : "/movimientos?estado=RECHAZADO",
      urgente: false,
    });
  }
  if (enRevision.length) {
    avisos.push({
      clave: "revision",
      texto: n(enRevision.length, "extracto en revisión", "extractos en revisión"),
      detalle: "Hay que confirmar la revisión para poder conciliar",
      href: enRevision.length === 1 ? `/conciliacion/${enRevision[0].id}` : "/conciliacion",
      urgente: false,
    });
  }
  if (conLineas.length) {
    avisos.push({
      clave: "conciliar",
      texto: n(conLineas.reduce((s, l) => s + l._count, 0), "línea de extracto sin conciliar", "líneas de extracto sin conciliar"),
      detalle: `En ${n(conLineas.length, "extracto", "extractos")}`,
      href: conLineas.length === 1 ? `/conciliacion/${conLineas[0].extractoId}` : "/conciliacion",
      urgente: false,
    });
  }
  return avisos.sort((a, b) => Number(b.urgente) - Number(a.urgente));
}

export function totalizar(items: Pick<ItemAgenda, "moneda" | "tipo" | "importe">[]): Total[] {
  const cero = new Prisma.Decimal(0);
  return (["ARS", "USD"] as const).flatMap((moneda) => {
    const deMoneda = items.filter((i) => i.moneda === moneda);
    const suma = (tipo: ItemAgenda["tipo"]) => deMoneda.filter((i) => i.tipo === tipo).reduce((s, i) => s.plus(i.importe), cero);
    return deMoneda.length ? [{ moneda, pagar: suma("EGRESO"), cobrar: suma("INGRESO") }] : [];
  });
}

/**
 * Lo que impacta en las cuentas desde hoy hasta dentro de DIAS_AGENDA días, con
 * el mismo criterio que el saldo proyectado (ver src/lib/saldos.ts). Los cheques
 * en cartera cuya fecha de pago ya pasó no tienen día previsto: van aparte.
 */
export async function agendaInicio(user: SessionUser) {
  const hoy = hoyDate();
  const hasta = new Date(hoy.getTime() + DIAS_AGENDA * DIA_MS);
  const [cuentas, movs, cuotas, atrasados] = await Promise.all([
    opcionesCuentas(user),
    db.movimiento.findMany({
      where: {
        ...(await whereAcceso(user)),
        estadoControl: { not: "RECHAZADO" },
        OR: [
          { medioPago: { not: "CHEQUE" }, fecha: { gt: hoy, lte: hasta } },
          { medioPago: { not: "CHEQUE" }, fecha: hoy, estadoControl: "PENDIENTE" },
          { medioPago: "CHEQUE", chequeEstado: "PENDIENTE", fechaPagoEfectiva: { gte: hoy, lte: hasta } },
          { medioPago: "CHEQUE", chequeEstado: "IMPUTADO", fechaPagoEfectiva: { gt: hoy, lte: hasta } },
        ],
      },
    }),
    cuotasPorImpactar(user, hasta),
    db.movimiento.findMany({
      where: { ...(await whereCartera(user)), fechaPagoEfectiva: { lt: hoy } },
      select: { tipo: true, importe: true, cuentaMoneda: { select: { moneda: true } } },
    }),
  ]);
  const porId = new Map(cuentas.map((c) => [c.id, c]));
  const cuenta = (id: number) => ({ cuenta: porId.get(id)?.label ?? "", moneda: porId.get(id)?.moneda ?? ("ARS" as const) });

  const items: ItemAgenda[] = [
    ...movs.map((m) => {
      const esCheque = m.medioPago === "CHEQUE";
      return {
        clave: `m${m.id}`,
        fecha: (esCheque ? m.fechaPagoEfectiva : m.fecha)!,
        origen: esCheque ? ("Cheque" as const) : ("Movimiento" as const),
        detalle: esCheque ? `${m.detalle} (N° ${m.numeroCheque})` : m.detalle,
        ...cuenta(m.cuentaMonedaId),
        tipo: m.tipo,
        importe: m.importe,
        sinControlar: m.estadoControl === "PENDIENTE",
        href: `/movimientos/${m.id}`,
      };
    }),
    ...cuotas
      .filter((q) => q.fecha >= hoy)
      .map((q) => ({
        clave: `c${q.id}`,
        fecha: q.fecha,
        origen: "Cuota" as const,
        detalle: `${q.compromiso.descripcion} (${q.numero}/${q.compromiso.cantidadCuotas})`,
        ...cuenta(q.compromiso.cuentaMonedaId),
        tipo: q.compromiso.tipoMovimiento,
        importe: q.importe,
        sinControlar: false,
        href: `/compromisos/${q.compromisoId}`,
      })),
  ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());

  return {
    hoy,
    hasta,
    items,
    totales: totalizar(items),
    chequesAtrasados: {
      cantidad: atrasados.length,
      totales: totalizar(atrasados.map((c) => ({ tipo: c.tipo, importe: c.importe, moneda: c.cuentaMoneda.moneda }))),
    },
  };
}
export type Agenda = Awaited<ReturnType<typeof agendaInicio>>;
