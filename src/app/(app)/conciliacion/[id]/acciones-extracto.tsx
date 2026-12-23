"use client";

import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/forms";
import { automatico, eliminar } from "../actions";

export function ConciliarAutomatico({ id }: { id: number }) {
  const [state, action] = useActionState(confirmable(automatico), initialFormState);
  return (
    <ActionForm action={action} className="grid gap-2">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <div>
        <SubmitButton pendingText="Buscando coincidencias…">Conciliar automáticamente</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function EliminarExtracto({ id }: { id: number }) {
  const [state, action] = useActionState(confirmable(eliminar), initialFormState);
  const [abierto, setAbierto] = useState(false);
  if (!abierto)
    return (
      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setAbierto(true)}>
        Eliminar extracto…
      </Button>
    );
  return (
    <ActionForm action={action} className="grid gap-2">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <p className="text-xs text-muted-foreground">Se borra el extracto importado y sus líneas (los movimientos del maestro no se tocan).</p>
      <div className="flex gap-2">
        <SubmitButton variant="destructive">Eliminar</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>Cancelar</Button>
      </div>
    </ActionForm>
  );
}
