"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePermiso } from "@/lib/auth/guards";
import { conCierre } from "@/lib/cierre";
import { zodErrors, type FormState } from "@/lib/forms";
import { leerMovimientoForm } from "@/lib/movimientos/schema";
import {
  aprobarMovimientos,
  crearMovimiento,
  editarMovimiento,
  MovimientoError,
  rechazarMovimiento,
  reenviarMovimiento,
} from "@/lib/movimientos/service";
import { idParam } from "@/lib/zod-helpers";

function revalidar(id?: number) {
  revalidatePath("/movimientos");
  revalidatePath("/pendientes");
  if (id) revalidatePath(`/movimientos/${id}`);
}

export async function guardarMovimiento(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = fd.get("id") ? idParam.parse(fd.get("id")) : null;
  const parsed = leerMovimientoForm(fd);
  if (!parsed.success) return zodErrors(parsed.error);

  return conCierre(user, fd, async () => {
    try {
      if (id) {
        const { cambios } = await editarMovimiento(user, id, parsed.data);
        revalidar(id);
        const n = Object.keys(cambios).length;
        return { ok: true, message: n ? `Movimiento actualizado (${n} campo${n > 1 ? "s" : ""}).` : "No había cambios para guardar." };
      }
      const mov = await crearMovimiento(user, parsed.data);
      revalidar();
      if (fd.get("siguiente") === "1") {
        return { ok: true, message: `Movimiento #${mov.id} guardado y enviado a control. Podés cargar el siguiente.` };
      }
      redirect(`/movimientos/${mov.id}?creado=1`);
    } catch (e) {
      if (e instanceof MovimientoError) return { error: e.message };
      throw e;
    }
  });
}

export async function aprobar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("pendientes.validar");
  const ids = z.array(idParam).min(1, "Seleccioná al menos un movimiento").safeParse(fd.getAll("id"));
  if (!ids.success) return { error: ids.error.issues[0].message };

  return conCierre(user, fd, async () => {
    const { aprobados, omitidos } = await aprobarMovimientos(user, ids.data);
    revalidar(ids.data.length === 1 ? ids.data[0] : undefined);
    if (aprobados === 0) return { error: `No se aprobó ningún movimiento: ${omitidos.join("; ")}.` };
    return {
      ok: true,
      message: `${aprobados} movimiento(s) aprobado(s).${omitidos.length ? ` Omitidos: ${omitidos.join("; ")}.` : ""}`,
    };
  });
}

export async function rechazar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("pendientes.validar");
  const id = idParam.parse(fd.get("id"));
  const motivo = String(fd.get("motivo") ?? "").trim();
  if (motivo.length < 3) return { error: "Indicá el motivo del rechazo.", fieldErrors: { motivo: ["Requerido"] } };

  return conCierre(user, fd, async () => {
    try {
      await rechazarMovimiento(user, id, motivo.slice(0, 500));
      revalidar(id);
      // No se avisa por email: quien lo cargó lo ve en Inicio y en Movimientos.
      return { ok: true, message: `Movimiento #${id} rechazado.` };
    } catch (e) {
      if (e instanceof MovimientoError) return { error: e.message };
      throw e;
    }
  });
}

export async function reenviar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  return conCierre(user, fd, async () => {
    try {
      await reenviarMovimiento(user, id);
      revalidar(id);
      return { ok: true, message: "Movimiento reenviado a control." };
    } catch (e) {
      if (e instanceof MovimientoError) return { error: e.message };
      throw e;
    }
  });
}
