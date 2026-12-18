"use client";

import { useActionState } from "react";
import { ActionForm, FormMessage, SelectField, SubmitButton } from "@/components/form";
import { Label } from "@/components/ui/label";
import { initialFormState } from "@/lib/forms";
import { importar } from "./actions";

export function ImportarForm({ cuentas }: { cuentas: { id: number; label: string }[] }) {
  const [state, action] = useActionState(importar, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-4 rounded-xl border p-5">
      <div>
        <h2 className="font-medium">Importar extracto</h2>
        <p className="text-xs text-muted-foreground">
          PDF descargado del homebanking. Se lee en este servidor (no se envía a ningún servicio externo). Formatos admitidos: Santander.
        </p>
      </div>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="archivo">Archivo PDF</Label>
          <input
            id="archivo"
            name="archivo"
            type="file"
            accept="application/pdf,.pdf"
            required
            className="text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-transparent file:px-3 file:py-1 file:text-sm hover:file:bg-muted"
          />
        </div>
        <SelectField label="Cuenta" name="cuentaBancariaId" defaultValue="" state={state}>
          <option value="">Detectar automáticamente (por CBU / número)</option>
          {cuentas.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </SelectField>
      </div>
      <div>
        <SubmitButton pendingText="Leyendo el PDF…">Importar</SubmitButton>
      </div>
    </ActionForm>
  );
}
