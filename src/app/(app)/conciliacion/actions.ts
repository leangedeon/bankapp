"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermiso } from "@/lib/auth/guards";
import { CierreError, cierreConfirmado, conCierre, fijarCierre } from "@/lib/cierre";
import {
  confirmarExtracto,
  conciliarConRecibo,
  conciliarAutomatico,
  crearDesdeLinea,
  desconciliar,
  editarLinea,
  eliminarExtracto,
  ExtractoError,
  ignorarLinea,
  ignorarLineas,
  eliminarLineas,
  importarExtracto,
  pagarCuotaDesdeLinea,
  verificarCierreLineas,
  verificarMovimiento,
} from "@/lib/extractos/service";
import { CompromisoError, desvincularCuota, vincularCuota } from "@/lib/compromisos/service";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/forms";
import { completarRecibo, MovimientoError } from "@/lib/movimientos/service";
import { fmtFecha } from "@/lib/format";
import { hoyISO } from "@/lib/movimientos/labels";
import { fecha, idParam, importe } from "@/lib/zod-helpers";

const MAX_BYTES = 15 * 1024 * 1024;

function revalidar(id?: number) {
  revalidatePath("/conciliacion");
  if (id) revalidatePath(`/conciliacion/${id}`);
  revalidatePath("/movimientos");
  revalidatePath("/cheques");
  revalidatePath("/compromisos", "layout");
}

async function ejecutar(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ExtractoError || e instanceof CompromisoError || e instanceof MovimientoError) return { error: e.message };
    throw e;
  }
}

export async function importar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const archivo = fd.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return { error: "Elegí el PDF del extracto." };
  if (archivo.size > MAX_BYTES) return { error: "El archivo supera los 15 MB." };
  const datos = new Uint8Array(await archivo.arrayBuffer());
  if (String.fromCharCode(...datos.slice(0, 5)) !== "%PDF-") return { error: "El archivo no es un PDF." };
  const cuenta = Number(fd.get("cuentaBancariaId")) || undefined;

  let ids: number[] = [];
  const r = await ejecutar(async () => {
    ids = await importarExtracto(user, { nombre: archivo.name, datos }, cuenta);
    return { ok: true };
  });
  if (!r.ok) return r;
  revalidar();
  redirect(`/conciliacion/${ids[0]}${ids.length > 1 ? `?otros=${ids.slice(1).join(",")}` : ""}`);
}

export async function guardarLinea(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const extractoId = idParam.parse(fd.get("extractoId"));
  const f = fecha.safeParse(fd.get("fecha"));
  const imp = importe.safeParse(String(fd.get("importe") ?? ""));
  const saldoTxt = String(fd.get("saldo") ?? "").trim();
  const saldo = saldoTxt ? importe.safeParse(saldoTxt) : null;
  const concepto = String(fd.get("concepto") ?? "").trim();
  if (!f.success || !imp.success || (saldo && !saldo.success) || !concepto) return { error: "Revisá fecha, concepto, importe y saldo." };
  return ejecutar(async () => {
    await editarLinea(user, idParam.parse(fd.get("lineaId")), {
      fecha: f.data,
      concepto,
      detalle: String(fd.get("detalle") ?? "").trim() || null,
      importe: imp.data,
      saldo: saldo?.success ? saldo.data : null,
    });
    revalidar(extractoId);
    return { ok: true, message: "Línea corregida." };
  });
}

export async function confirmar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  return ejecutar(async () => {
    const elegidas = fd.get("parcial") === "1" ? idsDe(fd) : undefined;
    const r = await confirmarExtracto(user, id, fd.get("forzar") === "on", elegidas);
    revalidar(id);
    return {
      ok: true,
      message: r.excluidas
        ? `Extracto confirmado con ${r.confirmadas} línea(s); ${r.excluidas} quedaron ignoradas. Ya podés conciliarlo.`
        : "Extracto confirmado. Ya podés conciliarlo.",
    };
  });
}

export async function eliminar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const r = await conCierre(user, fd, () => ejecutar(async () => {
    await eliminarExtracto(user, id);
    return { ok: true };
  }));
  if (!r.ok) return r;
  revalidar();
  redirect("/conciliacion");
}

export async function automatico(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  return conCierre(user, fd, () => ejecutar(async () => {
    const { vinculadas, revisadas } = await conciliarAutomatico(user, id);
    revalidar(id);
    return {
      ok: true,
      message: vinculadas
        ? `Se conciliaron ${vinculadas} de ${revisadas} línea(s) pendientes. Revisá el resto a mano.`
        : `No hubo coincidencias inequívocas entre ${revisadas} línea(s) pendientes.`,
    };
  }));
}

function idsDe(fd: FormData) {
  return fd
    .getAll("lineaId")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
}

/** Acciones sobre varias líneas seleccionadas a la vez. */
export async function operarLote(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const extractoId = idParam.parse(fd.get("extractoId"));
  const ids = idsDe(fd);
  if (ids.length === 0) return { error: "No hay líneas seleccionadas." };
  const op = fd.get("op");
  return conCierre(user, fd, () => ejecutar(async () => {
    if (op === "confirmar") {
      const { vinculadas, revisadas } = await conciliarAutomatico(user, extractoId, ids);
      revalidar(extractoId);
      const resto = revisadas - vinculadas;
      return vinculadas
        ? { ok: true, message: `Se conciliaron ${vinculadas} línea(s).${resto ? ` ${resto} sin coincidencia clara: resolvelas a mano.` : ""}` }
        : { error: "Ninguna de las líneas elegidas tiene una coincidencia clara en el maestro." };
    }
    if (op === "ignorar") {
      const nota = String(fd.get("nota") ?? "").trim().slice(0, 300) || null;
      const n = await ignorarLineas(user, extractoId, ids, true, nota);
      revalidar(extractoId);
      return { ok: true, message: `${n} línea(s) ignorada(s).` };
    }
    if (op === "eliminar") {
      const n = await eliminarLineas(user, extractoId, ids);
      revalidar(extractoId);
      return { ok: true, message: `${n} línea(s) eliminada(s).` };
    }
    if (op === "reactivar") {
      const n = await ignorarLineas(user, extractoId, ids, false);
      revalidar(extractoId);
      return { ok: true, message: `${n} línea(s) vuelven a estar pendientes.` };
    }
    if (op === "crear") {
      const cc = idParam.safeParse(fd.get("cuentaContableId"));
      if (!cc.success) return { error: "Elegí la cuenta contable." };
      const medioPago = String(fd.get("medioPago") ?? "");
      await verificarCierreLineas(user, extractoId, ids);
      const creados: number[] = [];
      const errores: string[] = [];
      for (const lineaId of ids) {
        try {
          creados.push((await crearDesdeLinea(user, lineaId, { cuentaContableId: cc.data, medioPago })).id);
        } catch (e) {
          if (!(e instanceof ExtractoError)) throw e;
          errores.push(e.message);
        }
      }
      revalidar(extractoId);
      if (creados.length === 0) return { error: `No se creó ningún movimiento: ${errores[0]}` };
      return {
        ok: true,
        message: `Se crearon y conciliaron ${creados.length} movimiento(s) (#${creados.join(", #")}), pendientes de control.${errores.length ? ` ${errores.length} con error: ${errores[0]}` : ""}`,
      };
    }
    return { error: "Operación inválida." };
  }));
}

/** Acciones sobre una línea: vincular, deshacer, ignorar, crear movimiento. */
export async function operarLinea(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const extractoId = idParam.parse(fd.get("extractoId"));
  const lineaId = idParam.parse(fd.get("lineaId"));
  const op = fd.get("op");
  return conCierre(user, fd, () => ejecutar(async () => {
    if (op === "vincular") {
      const mov = idParam.safeParse(fd.get("movimientoId"));
      if (!mov.success) return { error: "Indicá el número de movimiento." };
      await verificarMovimiento(user, mov.data);
      const recibo = String(fd.get("numeroRecibo") ?? "").trim().slice(0, 30) || null;
      await conciliarConRecibo(user, lineaId, mov.data, recibo);
      revalidar(extractoId);
      return { ok: true, message: `Conciliada con el movimiento #${mov.data}${recibo ? `, recibo ${recibo}` : ""}.` };
    }
    if (op === "recibo") {
      const recibo = String(fd.get("numeroRecibo") ?? "").trim().slice(0, 30);
      if (!recibo) return { error: "Ingresá el N° de recibo." };
      const l = await db.extractoLinea.findUnique({ where: { id: lineaId }, select: { extractoId: true, movimientoId: true } });
      if (!l || l.extractoId !== extractoId || !l.movimientoId) return { error: "La línea no está conciliada." };
      await completarRecibo(user, l.movimientoId, recibo);
      revalidar(extractoId);
      return { ok: true, message: `Recibo ${recibo} cargado.` };
    }
    if (op === "deshacer") {
      await desconciliar(user, lineaId);
      revalidar(extractoId);
      return { ok: true, message: "Conciliación deshecha." };
    }
    if (op === "ignorar") {
      const nota = String(fd.get("nota") ?? "").trim().slice(0, 300) || null;
      await ignorarLinea(user, lineaId, true, nota);
      revalidar(extractoId);
      return { ok: true, message: "Línea ignorada." };
    }
    if (op === "eliminar") {
      await eliminarLineas(user, extractoId, [lineaId]);
      revalidar(extractoId);
      return { ok: true, message: "Línea eliminada." };
    }
    if (op === "reactivar") {
      await ignorarLinea(user, lineaId, false);
      revalidar(extractoId);
      return { ok: true, message: "La línea vuelve a estar pendiente." };
    }
    if (op === "pagar_cuota") {
      const cuotaId = idParam.parse(fd.get("cuotaId"));
      const txt = (k: string) => String(fd.get(k) ?? "").trim() || undefined;
      const mov = await pagarCuotaDesdeLinea(user, lineaId, cuotaId, {
        clienteId: txt("clienteId"),
        numeroRecibo: txt("numeroRecibo"),
        numeroOrdenPago: txt("numeroOrdenPago"),
      });
      revalidar(extractoId);
      return { ok: true, message: `Cuota pagada: movimiento #${mov.id} creado y conciliado (pendiente de control).` };
    }
    if (op === "vincular_cuota" || op === "desvincular_cuota") {
      const cuotaId = idParam.parse(fd.get("cuotaId"));
      const l = await db.extractoLinea.findUnique({ where: { id: lineaId }, select: { extractoId: true, movimientoId: true } });
      if (!l || l.extractoId !== extractoId || !l.movimientoId) return { error: "La línea no está conciliada." };
      await verificarMovimiento(user, l.movimientoId);
      if (op === "desvincular_cuota") {
        await desvincularCuota(user, cuotaId);
        revalidar(extractoId);
        return { ok: true, message: "La cuota vuelve a estar pendiente de pago." };
      }
      const r = await vincularCuota(user, cuotaId, l.movimientoId);
      revalidar(extractoId);
      return { ok: true, message: `Movimiento #${l.movimientoId} vinculado a la cuota ${r.cuota}/${r.de} de "${r.descripcion}".` };
    }
    if (op === "crear") {
      const cc = idParam.safeParse(fd.get("cuentaContableId"));
      if (!cc.success) return { error: "Elegí la cuenta contable." };
      const mov = await crearDesdeLinea(user, lineaId, {
        cuentaContableId: cc.data,
        medioPago: String(fd.get("medioPago") ?? ""),
        clienteId: String(fd.get("clienteId") ?? "") || undefined,
        numeroRecibo: String(fd.get("numeroRecibo") ?? "") || undefined,
        numeroOrdenPago: String(fd.get("numeroOrdenPago") ?? "") || undefined,
      });
      revalidar(extractoId);
      return { ok: true, message: `Movimiento #${mov.id} creado y conciliado (pendiente de control).` };
    }
    return { error: "Operación inválida." };
  }));
}

/** Fija o quita la fecha de cierre de una o varias cuentas. */
export async function guardarCierre(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("conciliacion.cerrar");
  const ids = fd
    .getAll("cuenta")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) return { error: "Elegí al menos una cuenta." };
  const quitar = fd.get("op") === "quitar";
  const f = quitar ? null : fecha.safeParse(fd.get("fecha"));
  if (f && !f.success) return { error: "Ingresá la fecha de cierre.", fieldErrors: { fecha: ["Fecha inválida"] } };
  if (f?.data && f.data > new Date(`${hoyISO()}T00:00:00Z`)) return { error: "La fecha de cierre no puede ser futura." };
  try {
    const n = await fijarCierre(user, ids, f?.data ?? null, cierreConfirmado(fd));
    revalidar();
    if (!n) return { ok: true, message: "No había cambios para guardar." };
    return { ok: true, message: quitar ? `Se quitó la fecha de cierre de ${n} cuenta(s).` : `Fecha de cierre ${fmtFecha(f!.data!)} guardada en ${n} cuenta(s).` };
  } catch (e) {
    if (e instanceof CierreError) return { critico: e.aviso };
    throw e;
  }
}
