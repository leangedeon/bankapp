"use client";

import { useActionState, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { initialFormState } from "@/lib/forms";
import { restaurarBackup } from "./actions";

/** Botón "Restaurar" de un backup, con confirmación (contraseña + escribir RESTAURAR). */
export function RestaurarDialog({ archivo, fecha, deshabilitado }: { archivo: string; fecha: string; deshabilitado: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");
  const [state, action] = useActionState(async (p: Parameters<typeof restaurarBackup>[0], fd: FormData) => {
    const r = await restaurarBackup(p, fd);
    if (r.ok) setAbierto(false);
    return r;
  }, initialFormState);

  return (
    <Dialog
      open={abierto}
      onOpenChange={(o) => {
        setAbierto(o);
        if (!o) setConfirmacion("");
      }}
    >
      <DialogTrigger
        render={
          <Button variant="ghost" size="sm" disabled={deshabilitado} className="text-amber-700 hover:text-amber-800 dark:text-amber-400">
            <RotateCcw /> Restaurar
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Restaurar como base productiva</DialogTitle>
          <DialogDescription>
            Backup del <strong className="text-foreground">{fecha}</strong> (<span className="font-mono text-xs">{archivo}</span>).
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
          <p className="font-medium">Qué va a pasar:</p>
          <ul className="list-disc space-y-1 pl-5 text-xs">
            <li>Todos los datos vuelven a como estaban en ese momento: se pierde lo cargado o modificado después.</li>
            <li>Antes se hace automáticamente un backup de seguridad del estado actual, para poder volver atrás.</li>
            <li>La auditoría y el historial de backups se conservan completos.</li>
            <li>Los usuarios pueden tener que volver a ingresar.</li>
            <li>Solo se restauran backups de la misma versión del sistema.</li>
          </ul>
        </div>
        <ActionForm action={action} className="grid gap-3">
          <FormMessage state={state} />
          <input type="hidden" name="archivo" value={archivo} />
          <Field label="Tu contraseña" name="password" type="password" autoComplete="current-password" required state={state} />
          <Field
            label='Escribí "RESTAURAR" para confirmar'
            name="confirmacion"
            autoComplete="off"
            required
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.currentTarget.value)}
            state={state}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <SubmitButton variant="destructive" pendingText="Solicitando…" disabled={confirmacion.trim().toUpperCase() !== "RESTAURAR"}>
              Restaurar
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
