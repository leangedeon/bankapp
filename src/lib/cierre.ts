import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { cuentasMonedaPermitidas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";
import type { AvisoCritico, FormState } from "@/lib/forms";
import { fmtFecha } from "@/lib/format";
import type { Movimiento } from "@/generated/prisma/client";

/*
 * Fecha de cierre de cada cuenta: hasta ese día (inclusive) la conciliación se
 * dio por correcta. No bloquea los cambios anteriores, pero exige que la
 * persona los confirme a conciencia:
 *
 *   1. El servicio que va a modificar algo llama a `verificarCierre` con la
 *      cuenta y las fechas afectadas (antes y después del cambio).
 *   2. Si alguna cae en un período cerrado y no vino confirmado, corta con
 *      `CierreError` (dentro de una transacción, se deshace todo).
 *   3. `conCierre`, que envuelve a la server action, lo devuelve como aviso
 *      crítico. El cliente (`confirmable`, en components/aviso-critico.tsx)
 *      muestra el diálogo rojo y, si se acepta, reenvía con CAMPO_CONFIRMA.
 *
 * La verificación es del servidor: una acción que se olvide de usar
 * `conCierre` falla, no pasa de largo.
 */

const CAMPO_CONFIRMA = "confirmaCierre";

type Afectada = { cuentaMonedaId: number; cierre: Date; fecha: Date };
const contexto = new AsyncLocalStorage<{ confirmado: boolean; afectadas: Afectada[] }>();

export class CierreError extends Error {
  constructor(readonly aviso: AvisoCritico) {
    super(aviso.titulo);
  }
}

/** Días en que un movimiento pesa en la conciliación: el suyo y, en un cheque imputado, el de la imputación. */
type DatosCheque = { chequeEstado: Movimiento["chequeEstado"] | null; fechaPagoEfectiva: Date | null };
export function fechasDe(m: { fecha: Date } & DatosCheque) {
  return [m.fecha, ...fechasImputacion(m)];
}

/** Día en que un cheque impactó en la cuenta (nada, si sigue en cartera o fue rechazado). */
export function fechasImputacion(m: DatosCheque) {
  return m.chequeEstado === "IMPUTADO" && m.fechaPagoEfectiva ? [m.fechaPagoEfectiva] : [];
}

/** Días en que un movimiento impacta en la cuenta bancaria. */
export function fechasImpacto(m: Pick<Movimiento, "fecha" | "medioPago" | "chequeEstado" | "fechaPagoEfectiva">) {
  return m.medioPago === "CHEQUE" ? fechasImputacion(m) : [m.fecha];
}

/** Corta con el aviso crítico si algún cambio cae en un período cerrado y no fue confirmado. */
export async function verificarCierre(cambios: { cuentaMonedaId: number; fechas: Date[] }[]) {
  const ids = [...new Set(cambios.map((c) => c.cuentaMonedaId))];
  if (ids.length === 0) return;
  const cuentas = await db.cuentaMoneda.findMany({
    where: { id: { in: ids }, fechaCierre: { not: null } },
    include: { cuentaBancaria: { include: { sociedad: { select: { nombre: true } } } }, cierrePor: { select: { nombre: true } } },
  });
  const porId = new Map(cuentas.map((c) => [c.id, c]));
  const afectadas: Afectada[] = [];
  for (const c of cambios) {
    const cierre = porId.get(c.cuentaMonedaId)?.fechaCierre;
    if (!cierre) continue;
    const cerradas = c.fechas.filter((f) => f <= cierre).sort((a, b) => a.getTime() - b.getTime());
    if (cerradas.length) afectadas.push({ cuentaMonedaId: c.cuentaMonedaId, cierre, fecha: cerradas[0] });
  }
  if (afectadas.length === 0) return;

  const ctx = contexto.getStore();
  if (ctx?.confirmado) {
    ctx.afectadas.push(...afectadas);
    return;
  }
  throw new CierreError({
    titulo: "Estás por cambiar un período ya conciliado y cerrado",
    texto:
      "Hasta la fecha de cierre, los saldos se controlaron contra el banco y se dieron por correctos. Si seguís, pueden dejar de coincidir con el extracto.",
    detalles: [...new Set(afectadas.map((a) => a.cuentaMonedaId))].map((id) => {
      const c = porId.get(id)!;
      const dias = afectadas.filter((a) => a.cuentaMonedaId === id).map((a) => a.fecha.getTime());
      const primera = new Date(Math.min(...dias));
      const ultima = new Date(Math.max(...dias));
      return {
        titulo: `${c.cuentaBancaria.sociedad.nombre} · ${c.cuentaBancaria.banco} ${c.cuentaBancaria.numero} · ${c.moneda}`,
        texto: `Cerrada hasta el ${fmtFecha(c.fechaCierre)}${c.cierrePor ? ` por ${c.cierrePor.nombre}` : ""}. ${
          primera.getTime() === ultima.getTime() ? `Este cambio afecta al ${fmtFecha(primera)}.` : `Este cambio afecta fechas entre el ${fmtFecha(primera)} y el ${fmtFecha(ultima)}.`
        }`,
      };
    }),
    casilla: "Entiendo que voy a modificar movimientos ya conciliados y que queda registrado a mi nombre.",
    boton: "Modificar igual",
  });
}

const esRedirect = (e: unknown) => String((e as { digest?: unknown } | null)?.digest ?? "").startsWith("NEXT_REDIRECT");

/**
 * Envuelve una server action que puede tocar un período cerrado. Si el usuario
 * ya confirmó, deja constancia en la auditoría de que el cambio se hizo igual.
 */
export async function conCierre(user: SessionUser, fd: FormData, fn: () => Promise<FormState>): Promise<FormState> {
  const ctx = { confirmado: fd.get(CAMPO_CONFIRMA) === "1", afectadas: [] as Afectada[] };
  const registrar = async () => {
    for (const id of new Set(ctx.afectadas.map((a) => a.cuentaMonedaId))) {
      const propias = ctx.afectadas.filter((a) => a.cuentaMonedaId === id);
      await audit({
        usuarioId: user.id,
        accion: "cierre.modificar_periodo",
        entidad: "cuenta_moneda",
        entidadId: id,
        detalle: { fechaCierre: propias[0].cierre.toISOString().slice(0, 10), fechas: [...new Set(propias.map((a) => a.fecha.toISOString().slice(0, 10)))] },
      });
    }
  };
  return contexto.run(ctx, async () => {
    try {
      const r = await fn();
      if (r.ok) await registrar();
      return r;
    } catch (e) {
      if (e instanceof CierreError) return { critico: e.aviso };
      if (esRedirect(e)) await registrar();
      throw e;
    }
  });
}

/** Cuentas del usuario con su fecha de cierre, para la pantalla de Conciliación. */
export async function cuentasConCierre(user: SessionUser) {
  const permitidas = await cuentasMonedaPermitidas(user);
  return db.cuentaMoneda.findMany({
    where: { activa: true, cuentaBancaria: { activa: true, sociedad: { activa: true } }, ...(permitidas ? { id: { in: permitidas } } : {}) },
    include: { cuentaBancaria: { include: { sociedad: { select: { id: true, nombre: true } } } }, cierrePor: { select: { nombre: true } } },
    orderBy: [{ cuentaBancaria: { sociedad: { nombre: "asc" } } }, { cuentaBancaria: { banco: "asc" } }, { cuentaBancaria: { numero: "asc" } }, { moneda: "asc" }],
  });
}

/** Fija (o quita, con `null`) la fecha de cierre. Volver atrás una fecha ya fijada reabre días: se confirma aparte. */
export async function fijarCierre(user: SessionUser, ids: number[], fecha: Date | null, confirmado: boolean) {
  const cuentas = (await cuentasConCierre(user)).filter((c) => ids.includes(c.id));
  const cambian = cuentas.filter((c) => c.fechaCierre?.getTime() !== fecha?.getTime());
  const reabren = cambian.filter((c) => c.fechaCierre && (!fecha || fecha < c.fechaCierre));
  if (reabren.length && !confirmado) {
    throw new CierreError({
      titulo: "Estás por reabrir un período cerrado",
      texto: "Los días que quedan abiertos se van a poder modificar sin ningún aviso.",
      detalles: reabren.map((c) => ({
        titulo: `${c.cuentaBancaria.sociedad.nombre} · ${c.cuentaBancaria.banco} ${c.cuentaBancaria.numero} · ${c.moneda}`,
        texto: `Hoy está cerrada hasta el ${fmtFecha(c.fechaCierre)}. ${fecha ? `Pasaría a estar cerrada hasta el ${fmtFecha(fecha)}.` : "Quedaría sin fecha de cierre."}`,
      })),
      casilla: "Entiendo que estos días dejan de estar protegidos.",
      boton: "Reabrir el período",
    });
  }
  await db.$transaction(async (tx) => {
    for (const c of cambian) {
      await tx.cuentaMoneda.update({ where: { id: c.id }, data: { fechaCierre: fecha, cierrePorId: fecha ? user.id : null, cierreEn: fecha ? new Date() : null } });
      await audit(
        {
          usuarioId: user.id,
          accion: fecha ? "cierre.fijar" : "cierre.quitar",
          entidad: "cuenta_moneda",
          entidadId: c.id,
          detalle: { antes: c.fechaCierre?.toISOString().slice(0, 10) ?? null, hasta: fecha?.toISOString().slice(0, 10) ?? null },
        },
        tx,
      );
    }
  });
  return cambian.length;
}

export const cierreConfirmado = (fd: FormData) => fd.get(CAMPO_CONFIRMA) === "1";
