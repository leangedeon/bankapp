"use client";

import { useActionState } from "react";
import { ArchivoPdf } from "@/components/archivo-input";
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
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="archivo">Archivo PDF</Label>
          <ArchivoPdf id="archivo" name="archivo" required maxMB={15} />
        </div>
        <SelectField
          label="Cuenta" name="cuentaBancariaId" defaultValue="" state={state}
          vacio="Detectar automáticamente (por CBU / número)"
          opciones={cuentas}
        />
      </div>
      <div>
        <SubmitButton pendingText="Leyendo el PDF…">Importar</SubmitButton>
      </div>
    </ActionForm>
  );
}
