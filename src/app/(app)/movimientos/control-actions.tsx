"use client";

import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/forms";
import { aprobar, rechazar, reenviar } from "./actions";

/** Aprobar / rechazar un movimiento pendiente. */
export function ControlActions({ id, compacto = false }: { id: number; compacto?: boolean }) {
  const [aState, aAction] = useActionState(confirmable(aprobar), initialFormState);
  const [rState, rAction] = useActionState(confirmable(rechazar), initialFormState);
  const [rechazando, setRechazando] = useState(false);

  return (
    <div className="grid gap-2">
      <FormMessage state={aState.error ? aState : rState} />
      {!rechazando ? (
        <div className="flex flex-wrap gap-2">
          <ActionForm action={aAction}>
            <input type="hidden" name="id" value={id} />
            <SubmitButton pendingText="Aprobando…" className="bg-emerald-600 text-white hover:bg-emerald-700">
              {compacto ? "Aprobar" : "Aprobar movimiento"}
            </SubmitButton>
          </ActionForm>
          <Button type="button" variant="destructive" onClick={() => setRechazando(true)}>
            Rechazar
          </Button>
        </div>
      ) : (
        <ActionForm action={rAction} className="grid gap-2">
          <input type="hidden" name="id" value={id} />
          <label htmlFor={`motivo-${id}`} className="text-sm font-medium">
            Motivo del rechazo
          </label>
          <textarea
            id={`motivo-${id}`}
            name="motivo"
            rows={2}
            required
            autoFocus
            maxLength={500}
            className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <div className="flex gap-2">
            <SubmitButton variant="destructive" pendingText="Rechazando…">Confirmar rechazo</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setRechazando(false)}>
              Cancelar
            </Button>
          </div>
        </ActionForm>
      )}
    </div>
  );
}

export function ReenviarAction({ id }: { id: number }) {
  const [state, action] = useActionState(confirmable(reenviar), initialFormState);
  return (
    <div className="grid gap-2">
      <FormMessage state={state} />
      <ActionForm action={action}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton variant="outline" pendingText="Reenviando…">Reenviar a control</SubmitButton>
      </ActionForm>
    </div>
  );
}
