"use client";

import { useActionState } from "react";
import { ActionForm, CheckField, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { guardarSociedad } from "./actions";

type Sociedad = { id: number; nombre: string; cuit: string | null; activa: boolean };

export function SociedadForm({ sociedad }: { sociedad?: Sociedad }) {
  const [state, action] = useActionState(guardarSociedad, initialFormState);
  return (
    <ActionForm action={action} className="grid max-w-md gap-4">
      <FormMessage state={state} />
      {sociedad && <input type="hidden" name="id" value={sociedad.id} />}
      <Field label="Nombre / razón social" name="nombre" defaultValue={sociedad?.nombre} required state={state} />
      <Field label="CUIT" name="cuit" defaultValue={sociedad?.cuit ?? ""} placeholder="30-12345678-9" state={state} />
      {sociedad && <CheckField label="Activa" name="activa" defaultChecked={sociedad.activa} />}
      <div>
        <SubmitButton>{sociedad ? "Guardar cambios" : "Crear sociedad"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
