"use client";

import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { FechaInput } from "@/components/fecha-input";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { TextoSugerencias } from "@/components/texto-sugerencias";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/forms";
import { hoyISO } from "@/lib/movimientos/labels";
import { operarCheque } from "./actions";

/** Motivos habituales de rechazo bancario (se puede escribir otro). */
const MOTIVOS = [
  "Sin fondos suficientes",
  "Firma no conforme",
  "Defectos formales",
  "Cuenta cerrada",
  "Orden de no pagar",
  "Cheque vencido",
  "Rechazado por el librador (eCheq)",
];

const inputCls =
  "h-7 rounded-md border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * Acciones sobre un cheque. En cartera: una fecha + "Imputar" (ya figura en
 * el extracto ese día) o "Reprogramar" (se espera para esa fecha), o
 * "Rechazar" (fecha + motivo). Imputado: "Volver a cartera" o "Rechazar".
 * Rechazado: "Volver a cartera" (deshace el rechazo).
 */
export function ChequeAcciones({
  id,
  estado,
  fechaEfectiva,
  fechaMinima,
  layout = "fila",
}: {
  id: number;
  estado: "PENDIENTE" | "IMPUTADO" | "RECHAZADO";
  fechaEfectiva: string;
  fechaMinima?: string;
  layout?: "fila" | "bloque";
}) {
  const [state, action] = useActionState(confirmable(operarCheque), initialFormState);
  const [rechazando, setRechazando] = useState(false);
  const fila = layout === "fila";

  if (rechazando) {
    return (
      <div className={fila ? "ml-auto grid max-w-64 gap-1.5 text-left" : "grid max-w-sm gap-1.5"}>
        <FormMessage state={state} />
        <ActionForm action={action} className="grid gap-1.5">
          <input type="hidden" name="id" value={id} />
          <label className="grid gap-0.5 text-xs">
            Fecha del rechazo
            <FechaInput name="fecha" defaultValue={hoyISO()} required size="sm" />
          </label>
          <label className="grid gap-0.5 text-xs">
            Motivo
            <TextoSugerencias
              name="motivo"
              sugerencias={MOTIVOS}
              required
              maxLength={300}
              autoFocus
              placeholder="Ej.: Sin fondos suficientes"
              className={inputCls}
            />
          </label>
          <div className="flex gap-1.5">
            <SubmitButton name="op" value="rechazar" variant="destructive" pendingText="…" className="h-7 px-2 text-xs">
              Confirmar rechazo
            </SubmitButton>
            <Button type="button" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setRechazando(false)}>
              Cancelar
            </Button>
          </div>
        </ActionForm>
      </div>
    );
  }

  const botonRechazar = (
    <Button type="button" variant="ghost" className="h-7 px-2 text-xs text-destructive hover:text-destructive" onClick={() => setRechazando(true)}>
      Rechazar
    </Button>
  );

  if (estado !== "PENDIENTE") {
    return (
      <div className="grid gap-1.5">
        <FormMessage state={state} />
        <ActionForm action={action} className={fila ? "flex flex-wrap justify-end gap-1.5" : "flex flex-wrap gap-1.5"}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton variant="ghost" name="op" value="cartera" pendingText="…" className="h-7 px-2 text-xs">
            {estado === "RECHAZADO" ? "Deshacer rechazo" : "Volver a cartera"}
          </SubmitButton>
          {estado === "IMPUTADO" && botonRechazar}
        </ActionForm>
      </div>
    );
  }

  return (
    <div className={fila ? "ml-auto grid max-w-60 gap-1.5 text-left" : "grid gap-1.5"}>
      {(state.error || !fila) && <FormMessage state={state} />}
      <ActionForm action={action} className={fila ? "flex flex-wrap items-center justify-end gap-1.5" : "grid max-w-xs gap-2"}>
        <input type="hidden" name="id" value={id} />
        <FechaInput name="fecha" defaultValue={fechaEfectiva} min={fechaMinima} required aria-label="Fecha" size="sm" className="w-28" />
        <input
          name="motivoReprogramacion"
          maxLength={300}
          placeholder="Motivo de reprogramación (opcional)"
          aria-label="Motivo de reprogramación (opcional)"
          // Enter no debe enviar el formulario (el primer botón es "Imputar").
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          className={`${inputCls} ${fila ? "w-full" : ""}`}
        />
        <div className="flex flex-wrap gap-1.5">
          <SubmitButton name="op" value="imputar" pendingText="…" className="h-7 px-2 text-xs">
            Imputar
          </SubmitButton>
          <SubmitButton name="op" value="reprogramar" variant="outline" pendingText="…" className="h-7 px-2 text-xs">
            Reprogramar
          </SubmitButton>
          {botonRechazar}
        </div>
      </ActionForm>
    </div>
  );
}
