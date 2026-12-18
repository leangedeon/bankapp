"use client";

import { useActionState } from "react";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { guardarCorreo } from "./actions";

type Props = {
  cuenta: string;
  servidor: string;
  puerto: number;
  remitente: string;
  tieneClave: boolean;
  version: number;
};

export function CorreoForm({ cuenta, servidor, puerto, remitente, tieneClave, version }: Props) {
  const [state, action] = useActionState(guardarCorreo, initialFormState);
  return (
    // Al guardar cambia `version` y el formulario se rearma, con la clave vacía.
    <ActionForm action={action} className="grid gap-4" key={version}>
      <FormMessage state={state} />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field
          label="Cuenta de Gmail"
          name="cuenta"
          type="email"
          autoComplete="off"
          placeholder="nombre@gmail.com"
          defaultValue={cuenta}
          required
          state={state}
        />
        <Field
          label="Clave"
          name="clave"
          type="password"
          autoComplete="new-password"
          required={!tieneClave}
          placeholder={tieneClave ? "••••••••••••••••" : undefined}
          hint={tieneClave ? "Ya hay una clave guardada. Dejala vacía para conservarla." : "Contraseña de aplicación de 16 letras."}
          state={state}
        />
        <Field label="Servidor SMTP" name="servidor" autoComplete="off" defaultValue={servidor} required hint="Para Gmail: smtp.gmail.com" state={state} />
        <Field
          label="Puerto SMTP"
          name="puerto"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={puerto}
          required
          hint="Para Gmail: 465 o 587."
          state={state}
        />
        <Field
          label="Nombre del remitente"
          name="remitente"
          autoComplete="off"
          defaultValue={remitente}
          required
          hint={`Solo el nombre. Los emails salen como: ${remitente} <${cuenta || "tu cuenta de Gmail"}>`}
          className="sm:col-span-2"
          state={state}
        />
      </div>
      <div>
        <SubmitButton pendingText="Probando la conexión…">Guardar</SubmitButton>
      </div>
    </ActionForm>
  );
}
