"use client";

import { useActionState, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { confirmable } from "@/components/aviso-critico";
import { FechaInput } from "@/components/fecha-input";
import { ActionForm, FieldError, FormMessage, SubmitButton } from "@/components/form";
import { Label } from "@/components/ui/label";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { guardarCierre } from "./actions";

type Cuenta = { id: number; label: string; cierre: string; detalle: string };

/** Fecha hasta la que la conciliación de cada cuenta se dio por correcta. */
export function FechaCierre({ cuentas }: { cuentas: Cuenta[] }) {
  const [state, action] = useActionState(confirmable(guardarCierre), initialFormState);
  const [elegidas, setElegidas] = useState<Set<number>>(() => new Set(cuentas.length === 1 ? [cuentas[0].id] : []));
  const sel = cuentas.filter((c) => elegidas.has(c.id));
  const todas = cuentas.length > 0 && sel.length === cuentas.length;

  return (
    <section className="rounded-xl border p-5">
      <h2 className="flex items-center gap-2 font-medium">
        <LockKeyhole className="size-4 text-muted-foreground" /> Fecha de cierre
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Hasta esa fecha la conciliación es correcta. Si después alguien quiere cambiar algo de ese día para atrás, el sistema le pide que lo confirme.
      </p>
      <ActionForm action={action} className="grid gap-4">
        <FormMessage state={state} />
        <fieldset className="min-w-0">
          <legend className="sr-only">Cuentas</legend>
          {cuentas.length > 1 && (
            <label className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={todas}
                onChange={(e) => setElegidas(new Set(e.currentTarget.checked ? cuentas.map((c) => c.id) : []))}
              />
              Todas las cuentas
            </label>
          )}
          <ul className="max-h-56 divide-y overflow-y-auto">
            {cuentas.map((c) => (
              <li key={c.id}>
                <label className="flex items-start gap-2 py-2 text-sm">
                  <input
                    type="checkbox"
                    name="cuenta"
                    value={c.id}
                    className="mt-0.5"
                    checked={elegidas.has(c.id)}
                    onChange={(e) => {
                      const on = e.currentTarget.checked;
                      setElegidas((prev) => {
                        const n = new Set(prev);
                        if (on) n.add(c.id);
                        else n.delete(c.id);
                        return n;
                      });
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block">{c.label}</span>
                    <span className={cn("block text-xs", c.cierre ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>{c.detalle}</span>
                  </span>
                </label>
              </li>
            ))}
            {cuentas.length === 0 && <li className="py-2 text-sm text-muted-foreground">No hay cuentas activas.</li>}
          </ul>
        </fieldset>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="fecha-cierre">Cerrar hasta el</Label>
            <FechaInput id="fecha-cierre" name="fecha" />
            <FieldError state={state} name="fecha" />
          </div>
          <SubmitButton name="op" value="fijar" disabled={sel.length === 0}>Guardar fecha</SubmitButton>
          {sel.some((c) => c.cierre) && (
            <SubmitButton name="op" value="quitar" variant="ghost">Quitar cierre</SubmitButton>
          )}
        </div>
      </ActionForm>
    </section>
  );
}
