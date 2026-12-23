"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermiso } from "@/lib/auth/guards";
import { conCierre } from "@/lib/cierre";
import {
  actualizarImporteDesde,
  cancelarCompromiso,
  CompromisoError,
  compromisoSchema,
  crearCompromiso,
  datosBasicosSchema,
  editarCuota,
  editarDatosBasicos,
  pagarCuota,
  revertirPago,
} from "@/lib/compromisos/service";
import { formToObject, zodErrors, type FormState } from "@/lib/forms";
import { fecha, idParam, importe } from "@/lib/zod-helpers";

function revalidar(id?: number) {
  revalidatePath("/compromisos");
  if (id) revalidatePath(`/compromisos/${id}`);
  revalidatePath("/movimientos");
  revalidatePath("/pendientes");
}

async function ejecutar(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof CompromisoError) return { error: e.message };
    throw e;
  }
}

export async function crear(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const parsed = compromisoSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  let id = 0;
  const r = await ejecutar(async () => {
    id = (await crearCompromiso(user, parsed.data)).id;
    return { ok: true };
  });
  if (!r.ok) return r;
  revalidar();
  redirect(`/compromisos/${id}?creado=1`);
}

export async function guardarDatos(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const parsed = datosBasicosSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  return ejecutar(async () => {
    const n = await editarDatosBasicos(user, id, parsed.data);
    revalidar(id);
    return { ok: true, message: n ? "Datos actualizados." : "No había cambios." };
  });
}

/** Acciones sobre una cuota según el botón: guardar (fecha/importe), pagar o revertir. */
export async function operarCuota(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const cuotaId = idParam.parse(fd.get("cuotaId"));
  const compromisoId = idParam.parse(fd.get("compromisoId"));
  const op = fd.get("op");

  return conCierre(user, fd, () => ejecutar(async () => {
    if (op === "revertir") {
      await revertirPago(user, cuotaId);
      revalidar(compromisoId);
      return { ok: true, message: "La cuota volvió a quedar proyectada." };
    }
    const f = fecha.safeParse(fd.get("fecha"));
    const i = importe.safeParse(String(fd.get("importe") ?? ""));
    if (!f.success) return { error: "Fecha inválida." };
    if (!i.success || Number(i.data) <= 0) return { error: "Importe inválido." };

    if (op === "guardar") {
      await editarCuota(user, cuotaId, { fecha: f.data, importe: i.data });
      revalidar(compromisoId);
      return { ok: true, message: "Cuota actualizada." };
    }
    if (op === "pagar") {
      const mov = await pagarCuota(user, cuotaId, {
        fecha: f.data,
        importe: i.data,
        clienteId: String(fd.get("clienteId") ?? "") || undefined,
        numeroRecibo: String(fd.get("numeroRecibo") ?? "") || undefined,
        numeroOrdenPago: String(fd.get("numeroOrdenPago") ?? "") || undefined,
      });
      revalidar(compromisoId);
      return { ok: true, message: `Pago registrado: movimiento #${mov.id}, pendiente de control.` };
    }
    return { error: "Operación inválida." };
  }));
}

export async function actualizarImporte(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const desde = idParam.safeParse(fd.get("desde"));
  const i = importe.safeParse(String(fd.get("importe") ?? ""));
  if (!desde.success) return { error: "Indicá desde qué cuota." };
  if (!i.success || Number(i.data) <= 0) return { error: "Importe inválido." };
  return ejecutar(async () => {
    const n = await actualizarImporteDesde(user, id, desde.data, i.data);
    revalidar(id);
    return n ? { ok: true, message: `${n} cuota(s) actualizada(s).` } : { error: "No hay cuotas proyectadas desde esa cuota." };
  });
}

export async function cancelar(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const motivo = String(fd.get("motivo") ?? "").trim();
  if (motivo.length < 3) return { error: "Indicá el motivo de la cancelación." };
  return ejecutar(async () => {
    const n = await cancelarCompromiso(user, id, motivo.slice(0, 300));
    revalidar(id);
    return { ok: true, message: `Compromiso cancelado. ${n} cuota(s) anulada(s).` };
  });
}
