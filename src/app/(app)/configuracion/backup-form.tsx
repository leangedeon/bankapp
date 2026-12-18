"use client";

import { useActionState } from "react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { backupAhora, guardarBackup } from "./actions";

const inputCls =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function BackupForm({ hora, retencion }: { hora: number; retencion: number }) {
  const [state, action] = useActionState(guardarBackup, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-3">
      <FormMessage state={state} />
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Hora del backup diario
          <select name="hora" defaultValue={hora} className={inputCls}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Conservar backups (días)
          <input name="retencion" type="number" min={1} max={3650} defaultValue={retencion} required className={`${inputCls} w-28`} />
        </label>
        <SubmitButton pendingText="Guardando…">Guardar</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function BackupAhora({ solicitado }: { solicitado: boolean }) {
  const [state, action] = useActionState(backupAhora, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-2">
      <FormMessage state={state} />
      <div>
        <SubmitButton variant="outline" pendingText="Solicitando…" disabled={solicitado}>
          {solicitado ? "Backup en curso…" : "Hacer backup ahora"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
