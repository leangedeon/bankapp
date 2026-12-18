"use client";

import { useActionState, useState } from "react";
import { ActionForm, CheckField, Field, FormMessage, SelectField, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { MEDIOS_CUOTA } from "@/lib/compromisos/calendario";
import { initialFormState } from "@/lib/forms";
import { MEDIO_LABEL } from "@/lib/movimientos/labels";
import { actualizarImporte, cancelar, guardarDatos } from "../actions";

export function DatosCompromisoForm({
  compromiso,
  contables,
}: {
  compromiso: { id: number; descripcion: string; cuentaContableId: number; medioPago: (typeof MEDIOS_CUOTA)[number]; observaciones: string | null };
  contables: { id: number; label: string }[];
}) {
  const [state, action] = useActionState(guardarDatos, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={compromiso.id} />
      <Field label="Descripción" name="descripcion" defaultValue={compromiso.descripcion} required state={state} />
      <SelectField label="Cuenta contable" name="cuentaContableId" defaultValue={compromiso.cuentaContableId} state={state}>
        {contables.map((c) => (
          <option key={c.id} value={c.id}>{c.label}</option>
        ))}
      </SelectField>
      <SelectField label="Medio de pago" name="medioPago" defaultValue={compromiso.medioPago} state={state}>
        {MEDIOS_CUOTA.map((m) => (
          <option key={m} value={m}>{MEDIO_LABEL[m]}</option>
        ))}
      </SelectField>
      <div className="grid gap-1.5">
        <label htmlFor="observaciones" className="text-sm font-medium">Observaciones</label>
        <textarea
          id="observaciones"
          name="observaciones"
          rows={3}
          defaultValue={compromiso.observaciones ?? ""}
          className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <div>
        <SubmitButton variant="outline">Guardar datos</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function ActualizarImporteForm({ id, proximaCuota }: { id: number; proximaCuota: number }) {
  const [state, action] = useActionState(actualizarImporte, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Desde la cuota N°" name="desde" type="number" min={1} defaultValue={proximaCuota} required state={state} />
        <Field label="Nuevo importe" name="importe" inputMode="decimal" placeholder="0,00" required state={state} />
      </div>
      <div>
        <SubmitButton variant="outline">Actualizar cuotas</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function CancelarCompromiso({ id }: { id: number }) {
  const [state, action] = useActionState(cancelar, initialFormState);
  const [abierto, setAbierto] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  if (!abierto) {
    return (
      <Button variant="destructive" onClick={() => setAbierto(true)}>
        Cancelar compromiso…
      </Button>
    );
  }
  return (
    <ActionForm action={action} className="grid gap-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <Field label="Motivo" name="motivo" placeholder="Precancelación del préstamo" required state={state} />
      <CheckField
        label="Entiendo que las cuotas no pagadas se anulan y dejan de proyectarse."
        name="confirmo"
        checked={confirmado}
        onChange={(e) => setConfirmado(e.currentTarget.checked)}
      />
      <div className="flex gap-2">
        {confirmado && <SubmitButton variant="destructive">Confirmar cancelación</SubmitButton>}
        <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>Volver</Button>
      </div>
    </ActionForm>
  );
}
