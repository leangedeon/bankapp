"use server";

import { revalidatePath } from "next/cache";
import { requirePermiso } from "@/lib/auth/guards";
import { conCierre } from "@/lib/cierre";
import { imputarCheque, rechazarCheque, reprogramarCheque, volverACartera } from "@/lib/cheques";
import type { FormState } from "@/lib/forms";
import { MovimientoError } from "@/lib/movimientos/service";
import { fecha, idParam } from "@/lib/zod-helpers";

function revalidar(id: number) {
  revalidatePath("/cheques");
  revalidatePath("/movimientos");
  revalidatePath(`/movimientos/${id}`);
  revalidatePath("/seguimiento-rechazados", "layout");
}

/** Una sola action para el formulario de cada cheque: el botón elegido define la operación. */
export async function operarCheque(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("movimientos.gestionar");
  const id = idParam.parse(fd.get("id"));
  const op = fd.get("op");

  return conCierre(user, fd, async () => {
    try {
      if (op === "cartera") {
        await volverACartera(user, id);
        revalidar(id);
        return { ok: true, message: "Cheque en cartera nuevamente." };
      }
      const f = fecha.safeParse(fd.get("fecha"));
      if (!f.success) return { error: "Ingresá una fecha válida." };
      if (op === "imputar") {
        await imputarCheque(user, id, f.data);
        revalidar(id);
        return { ok: true, message: "Cheque imputado." };
      }
      if (op === "rechazar") {
        const motivo = String(fd.get("motivo") ?? "").trim().slice(0, 300);
        if (!motivo) return { error: "Indicá el motivo del rechazo." };
        await rechazarCheque(user, id, f.data, motivo);
        revalidar(id);
        return { ok: true, message: "Cheque marcado como rechazado." };
      }
      if (op === "reprogramar") {
        const motivo = String(fd.get("motivoReprogramacion") ?? "").trim().slice(0, 300) || null;
        await reprogramarCheque(user, id, f.data, motivo);
        revalidar(id);
        return { ok: true, message: "Fecha de pago efectiva actualizada." };
      }
      return { error: "Operación inválida." };
    } catch (e) {
      if (e instanceof MovimientoError) return { error: e.message };
      throw e;
    }
  });
}
