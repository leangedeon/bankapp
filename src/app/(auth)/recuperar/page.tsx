"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { solicitarReset } from "../actions";

export default function RecuperarPage() {
  const [state, action] = useActionState(solicitarReset, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-4">
      <div>
        <h2 className="font-medium">Restablecer contraseña</h2>
        <p className="text-sm text-muted-foreground">Te enviamos un link a tu email.</p>
      </div>
      <FormMessage state={state} />
      {!state.ok && (
        <>
          <Field label="Email" name="email" type="email" required autoFocus state={state} />
          <SubmitButton pendingText="Enviando…" className="w-full">
            Enviar link
          </SubmitButton>
        </>
      )}
      <Link href="/login" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Volver al ingreso
      </Link>
    </ActionForm>
  );
}
