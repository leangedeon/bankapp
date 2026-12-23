"use client";

import { useActionState, useEffect, useRef } from "react";
import { ActionForm, FechaField, Field, FieldError, FormMessage, SubmitButton } from "@/components/form";
import { Label } from "@/components/ui/label";
import { initialFormState } from "@/lib/forms";
import { anotar, cerrar, guardar } from "../actions";

export type DatosSeguimiento = {
  entregadoA: string;
  fechaEntrega: string;
  notaDebitoNumero: string;
  notaDebitoFecha: string;
  fechaPagoProveedor: string;
  numeroOrdenPago: string;
  fechaCobro: string;
  fechaDevolucion: string;
};

export function SeguimientoForm({ id, datos, recibido }: { id: number; datos: DatosSeguimiento; recibido: boolean }) {
  const [state, action] = useActionState(guardar, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-5">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="N° de nota de débito interna" name="notaDebitoNumero" defaultValue={datos.notaDebitoNumero} maxLength={30} state={state} />
        <FechaField label="Fecha de nota de débito interna" name="notaDebitoFecha" defaultValue={datos.notaDebitoFecha} state={state} />
        <FechaField label="Fecha de pago al proveedor" name="fechaPagoProveedor" defaultValue={datos.fechaPagoProveedor} state={state} />
        <Field label="N° de orden de pago" name="numeroOrdenPago" defaultValue={datos.numeroOrdenPago} maxLength={30} state={state} />
        <FechaField label="Fecha de cobro" name="fechaCobro" defaultValue={datos.fechaCobro} state={state} />
        <FechaField label="Fecha de devolución física / endoso" name="fechaDevolucion" defaultValue={datos.fechaDevolucion} state={state} />
      </div>
      <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
        <Field
          label="A quién se lo entregamos"
          name="entregadoA"
          defaultValue={datos.entregadoA}
          maxLength={200}
          hint={recibido ? "Proveedor al que se le endosó, si se usó para pagar." : "Proveedor o persona que recibió el cheque."}
          state={state}
        />
        <FechaField label="Cuándo se entregó" name="fechaEntrega" defaultValue={datos.fechaEntrega} state={state} />
      </div>
      <div>
        <SubmitButton>Guardar seguimiento</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function CierreSeguimiento({ id, cerrado }: { id: number; cerrado: boolean }) {
  const [state, action] = useActionState(cerrar, initialFormState);
  return (
    <ActionForm action={action} className="grid gap-2">
      {state.error && <FormMessage state={state} />}
      <input type="hidden" name="id" value={id} />
      <div>
        <SubmitButton name="op" value={cerrado ? "reabrir" : "cerrar"} variant={cerrado ? "outline" : "default"}>
          {cerrado ? "Reabrir seguimiento" : "Cerrar seguimiento"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function NotaForm({ id }: { id: number }) {
  const [state, action] = useActionState(anotar, initialFormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <ActionForm ref={ref} action={action} className="grid gap-2">
      {state.error && <FormMessage state={state} />}
      <input type="hidden" name="id" value={id} />
      <Label htmlFor="nota">Agregar una nota</Label>
      <textarea
        id="nota"
        name="nota"
        rows={3}
        required
        maxLength={2000}
        className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      />
      {!state.error && <FieldError state={state} name="nota" />}
      <div>
        <SubmitButton variant="outline">Agregar nota</SubmitButton>
      </div>
    </ActionForm>
  );
}
