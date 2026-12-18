"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermiso } from "@/lib/auth/guards";
import { zodErrors, type FormState } from "@/lib/forms";
import { appUrl, plantilla, sendMail } from "@/lib/mail";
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
import { APP_NOMBRE } from "@/lib/marca";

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
}

export async function aprobar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("pendientes.validar");
  const ids = z.array(idParam).min(1, "Seleccioná al menos un movimiento").safeParse(fd.getAll("id"));
  if (!ids.success) return { error: ids.error.issues[0].message };

  const { aprobados, omitidos } = await aprobarMovimientos(user, ids.data);
  revalidar(ids.data.length === 1 ? ids.data[0] : undefined);
  if (aprobados === 0) return { error: `No se aprobó ningún movimiento: ${omitidos.join("; ")}.` };
  return {
    ok: true,
    message: `${aprobados} movimiento(s) aprobado(s).${omitidos.length ? ` Omitidos: ${omitidos.join("; ")}.` : ""}`,
  };
}

export async function rechazar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("pendientes.validar");
  const id = idParam.parse(fd.get("id"));
  const motivo = String(fd.get("motivo") ?? "").trim();
  if (motivo.length < 3) return { error: "Indicá el motivo del rechazo.", fieldErrors: { motivo: ["Requerido"] } };

  try {
    const mov = await rechazarMovimiento(user, id, motivo.slice(0, 500));
    revalidar(id);
    // Aviso a quien lo cargó (si falla el envío, no se interrumpe el rechazo).
    const creador = await db.usuario.findUnique({ where: { id: mov.creadoPorId } });
    if (creador?.activo) {
      await sendMail({
        to: creador.email,
        subject: `Movimiento #${id} rechazado — ${APP_NOMBRE}`,
        ...plantilla({
          saludo: `Hola ${creador.nombre},`,
          parrafos: [`${user.nombre} rechazó el movimiento #${id} ("${mov.detalle}").`, `Motivo: ${motivo}`],
          boton: { texto: "Revisar el movimiento", url: appUrl(`/movimientos/${id}`) },
          nota: "Podés corregirlo y reenviarlo a control desde la misma pantalla.",
        }),
      });
    }
    return { ok: true, message: `Movimiento #${id} rechazado.` };
  } catch (e) {
    if (e instanceof MovimientoError) return { error: e.message };
    throw e;
  }
}

export async function reenviar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  try {
    await reenviarMovimiento(user, id);
    revalidar(id);
    return { ok: true, message: "Movimiento reenviado a control." };
  } catch (e) {
    if (e instanceof MovimientoError) return { error: e.message };
    throw e;
  }
}
