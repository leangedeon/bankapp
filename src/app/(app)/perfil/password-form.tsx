"use client";

import { useActionState } from "react";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { cambiarPassword } from "./actions";

export function PasswordForm() {
  const [state, action] = useActionState(cambiarPassword, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-4" key={state.ok ? "ok" : "form"}>
      <FormMessage state={state} />
      <Field label="Contraseña actual" name="actual" type="password" autoComplete="current-password" required state={state} />
      <Field label="Nueva contraseña" name="password" type="password" autoComplete="new-password" required hint="Mínimo 10 caracteres." state={state} />
      <Field label="Repetir nueva contraseña" name="confirmacion" type="password" autoComplete="new-password" required state={state} />
      <SubmitButton>Cambiar contraseña</SubmitButton>
    </ActionForm>
  );
}
