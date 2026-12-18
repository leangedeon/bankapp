"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { login } from "../actions";

export function LoginForm({ restablecida }: { restablecida: boolean }) {
  const [state, action] = useActionState(login, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-4">
      {restablecida && !state.error && (
        <FormMessage state={{ message: "Contraseña actualizada. Ya podés ingresar." }} />
      )}
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="username" required autoFocus state={state} />
      <Field label="Contraseña" name="password" type="password" autoComplete="current-password" required state={state} />
      <SubmitButton pendingText="Ingresando…" className="w-full">
        Ingresar
      </SubmitButton>
      <Link href="/recuperar" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Olvidé mi contraseña
      </Link>
    </ActionForm>
  );
}
