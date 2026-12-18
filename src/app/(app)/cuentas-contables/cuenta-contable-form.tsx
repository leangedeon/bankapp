"use client";

import { useActionState, useEffect, useRef } from "react";
import { ActionForm, CheckField, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { guardarCuentaContable } from "./actions";

type Cuenta = { id: number; codigo: string; descripcion: string; activa: boolean };

export function CuentaContableForm({ cuenta }: { cuenta?: Cuenta }) {
  const [state, action] = useActionState(guardarCuentaContable, initialFormState);
  const ref = useRef<HTMLFormElement>(null);

  // Al crear con éxito, limpia el formulario para cargar la siguiente.
  useEffect(() => {
    if (state.ok && !cuenta) ref.current?.reset();
  }, [state, cuenta]);

  return (
    <ActionForm ref={ref} action={action} className="grid gap-4">
      <FormMessage state={state} />
      {cuenta && <input type="hidden" name="id" value={cuenta.id} />}
      <Field label="Código" name="codigo" defaultValue={cuenta?.codigo} placeholder="1234" required state={state} />
      <Field label="Descripción" name="descripcion" defaultValue={cuenta?.descripcion} placeholder="Pago de impuestos" required state={state} />
      {cuenta && <CheckField label="Activa" name="activa" defaultChecked={cuenta.activa} />}
      <div>
        <SubmitButton>{cuenta ? "Guardar cambios" : "Agregar"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
