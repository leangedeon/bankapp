"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { restablecer } from "../actions";

export function RestablecerForm({ token }: { token: string }) {
  const [state, action] = useActionState(restablecer, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-4">
      <h2 className="font-medium">Nueva contraseña</h2>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        autoFocus
        hint="Mínimo 10 caracteres."
        state={state}
      />
      <Field label="Repetir contraseña" name="confirmacion" type="password" autoComplete="new-password" required state={state} />
      <SubmitButton className="w-full">Guardar contraseña</SubmitButton>
      <Link href="/recuperar" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Pedir un link nuevo
      </Link>
    </ActionForm>
  );
}
