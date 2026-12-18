"use client";

import { useActionState } from "react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { cerrarSesionesUsuario, enviarResetUsuario } from "../actions";

export function AccionesUsuario({ id, sesionesAbiertas }: { id: number; sesionesAbiertas: number }) {
  const [reset, resetAction] = useActionState(enviarResetUsuario, initialFormState);
  const [ses, sesAction] = useActionState(cerrarSesionesUsuario, initialFormState);
  return (
    <aside className="grid content-start gap-4">
      <div className="grid gap-2 rounded-xl border p-4">
        <h2 className="text-sm font-medium">Contraseña</h2>
        <p className="text-xs text-muted-foreground">Envía al usuario un link para definir una nueva contraseña (válido 60 minutos).</p>
        <FormMessage state={reset} />
        <ActionForm action={resetAction}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton variant="outline" pendingText="Enviando…">Enviar link de restablecimiento</SubmitButton>
        </ActionForm>
      </div>
      <div className="grid gap-2 rounded-xl border p-4">
        <h2 className="text-sm font-medium">Sesiones</h2>
        <p className="text-xs text-muted-foreground">Sesiones abiertas: {sesionesAbiertas}</p>
        <FormMessage state={ses} />
        <ActionForm action={sesAction}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton variant="outline" pendingText="Cerrando…">Cerrar todas las sesiones</SubmitButton>
        </ActionForm>
      </div>
    </aside>
  );
}
