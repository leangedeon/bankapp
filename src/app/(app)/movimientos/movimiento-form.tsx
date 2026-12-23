"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { ClienteCombo, type ClienteOpcion } from "@/components/cliente-field";
import { ActionForm, FechaField, Field, FieldError, FormMessage, SelectField, SubmitButton } from "@/components/form";
import { Label } from "@/components/ui/label";
import { initialFormState } from "@/lib/forms";
import { CHEQUE_LABEL, hoyISO, MEDIO_LABEL, MEDIOS_SIN_COMPROBANTE, nombreDiaISO, type MedioPago } from "@/lib/movimientos/labels";
import { cn } from "@/lib/utils";
import { guardarMovimiento } from "./actions";

export type MovimientoFormData = {
  id: number;
  estadoControl: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  tipo: "INGRESO" | "EGRESO";
  cuentaMonedaId: number;
  cuentaContableId: number;
  fecha: string;
  importe: string;
  detalle: string;
  detalleOriginal: string;
  medioPago: MedioPago;
  chequeTipo: "FISICO" | "ELECTRONICO" | null;
  numeroCheque: string | null;
  fechaPagoOriginal: string;
  fechaPagoEfectiva: string;
  cliente: ClienteOpcion | null;
  codigoCliente: number | null; // dato anterior a los clientes con nombre
  numeroRecibo: string | null;
  numeroOrdenPago: string | null;
  observaciones: string | null;
};

type Opcion = { id: number; label: string; moneda?: "ARS" | "USD" };

// Campos que se limpian al "guardar y cargar otro" (se conservan cuenta, fecha, tipo, medio y cuenta contable).
const LIMPIAR_AL_SEGUIR = ["importe", "detalle", "numeroCheque", "numeroRecibo", "numeroOrdenPago", "observaciones"];

export function MovimientoForm({
  cuentas,
  contables,
  clientes,
  movimiento,
}: {
  cuentas: Opcion[];
  contables: Opcion[];
  clientes: ClienteOpcion[];
  movimiento?: MovimientoFormData;
}) {
  const [state, action] = useActionState(confirmable(guardarMovimiento), initialFormState);
  const ref = useRef<HTMLFormElement>(null);
  const [tipo, setTipo] = useState(movimiento?.tipo ?? "EGRESO");
  const [medio, setMedio] = useState<MedioPago>(movimiento?.medioPago ?? "TRANSFERENCIA");
  const [cuentaId, setCuentaId] = useState(String(movimiento?.cuentaMonedaId ?? (cuentas.length === 1 ? cuentas[0].id : "")));
  const [vuelta, setVuelta] = useState(0); // cuenta los "guardar y cargar otro": vacía el cliente
  const [visto, setVisto] = useState(state);
  const [fecha, setFecha] = useState(movimiento?.fecha ?? hoyISO());

  const aprobado = movimiento?.estadoControl === "APROBADO";
  const moneda = cuentas.find((c) => String(c.id) === cuentaId)?.moneda;
  const conComprobante = !MEDIOS_SIN_COMPROBANTE.includes(medio);

  if (state !== visto) {
    setVisto(state);
    if (state.ok && !movimiento) setVuelta((v) => v + 1);
  }

  useEffect(() => {
    if (!state.ok || movimiento || !ref.current) return;
    for (const n of LIMPIAR_AL_SEGUIR) {
      const el = ref.current.elements.namedItem(n);
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.value = "";
    }
    (ref.current.elements.namedItem("importe") as HTMLInputElement | null)?.focus();
  }, [state, movimiento]);

  return (
    <ActionForm ref={ref} action={action} className="grid max-w-3xl gap-6">
      <FormMessage state={state} />
      {movimiento && <input type="hidden" name="id" value={movimiento.id} />}

      {/* Tipo */}
      <div className="grid gap-1.5">
        <Label>Tipo</Label>
        <div className="inline-flex w-fit rounded-lg border p-0.5">
          {(["INGRESO", "EGRESO"] as const).map((t) => (
            <label
              key={t}
              className={cn(
                "cursor-pointer rounded-md px-4 py-1.5 text-sm",
                tipo === t && (t === "INGRESO" ? "bg-emerald-600 text-white" : "bg-red-600 text-white"),
              )}
            >
              <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} className="sr-only" />
              {t === "INGRESO" ? "Ingreso" : "Egreso"}
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Cuenta" name="cuentaMonedaId" value={cuentaId} onChange={(e) => setCuentaId(e.currentTarget.value)} required state={state}
          vacio="Elegí una cuenta…"
          opciones={cuentas}
        />
        <SelectField
          label="Cuenta contable" name="cuentaContableId" defaultValue={movimiento?.cuentaContableId ?? ""} required state={state}
          vacio="Elegí una cuenta contable…"
          opciones={contables}
        />

        <FechaField
          label={<>Fecha <span className="font-normal text-muted-foreground">{nombreDiaISO(fecha)}</span></>}
          name="fecha"
          value={fecha}
          onValueChange={setFecha}
          required
          state={state}
        />
        <Field
          label={`Importe${moneda ? ` (${moneda})` : ""}`}
          name="importe"
          defaultValue={movimiento?.importe}
          inputMode="decimal"
          placeholder="0,00"
          required
          state={state}
        />
      </div>

      <div className="grid gap-1.5">
        <Field label="Detalle" name="detalle" defaultValue={movimiento?.detalle} required state={state} />
        {movimiento && movimiento.detalleOriginal !== movimiento.detalle && (
          <p className="text-xs text-muted-foreground">Detalle original: {movimiento.detalleOriginal}</p>
        )}
      </div>

      {/* Medio de pago */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Medio de pago" name="medioPago" value={medio} onChange={(e) => setMedio(e.currentTarget.value as MedioPago)} state={state}
          opciones={Object.entries(MEDIO_LABEL).map(([id, label]) => ({ id, label }))}
        />
        {medio === "CHEQUE" && (
          <SelectField
            label="Tipo de cheque" name="chequeTipo" defaultValue={movimiento?.chequeTipo ?? ""} state={state}
            vacio="Elegí…"
            opciones={Object.entries(CHEQUE_LABEL).map(([id, label]) => ({ id, label }))}
          />
        )}
      </div>

      {medio === "CHEQUE" && (
        <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2">
          <Field label="N° de cheque" name="numeroCheque" defaultValue={movimiento?.numeroCheque ?? ""} state={state} />
          {aprobado && movimiento.fechaPagoOriginal ? (
            <>
              <div className="grid gap-1.5">
                <Label>Fecha de pago original</Label>
                <p className="flex h-8 items-center text-sm">
                  {movimiento.fechaPagoOriginal.split("-").reverse().join("/")}
                  <span className="ml-2 text-xs text-muted-foreground">{nombreDiaISO(movimiento.fechaPagoOriginal)}</span>
                </p>
              </div>
              <FechaField
                label="Fecha de pago efectiva"
                name="fechaPagoEfectiva"
                defaultValue={movimiento.fechaPagoEfectiva}
                hint="Ajustala para que coincida con el extracto bancario."
                state={state}
              />
            </>
          ) : (
            <FechaField
              label="Fecha de pago"
              name="fechaPago"
              defaultValue={movimiento?.fechaPagoOriginal ?? ""}
              hint="Queda registrada como fecha original; luego se puede ajustar la efectiva."
              state={state}
            />
          )}
        </div>
      )}

      {conComprobante && (
        <div className="grid gap-4 sm:grid-cols-2">
          {tipo === "INGRESO" ? (
            <>
              <div className="grid content-start gap-1.5">
                <Label htmlFor="clienteId">Cliente</Label>
                <ClienteCombo
                  key={vuelta}
                  id="clienteId"
                  clientes={clientes}
                  inicial={movimiento?.cliente}
                  aria-invalid={!!state.fieldErrors?.clienteId}
                />
                {movimiento?.codigoCliente != null && <input type="hidden" name="clienteAnterior" value="1" />}
                {movimiento?.codigoCliente != null && !state.fieldErrors?.clienteId && (
                  <p className="text-xs text-muted-foreground">Código de cliente anterior: {movimiento.codigoCliente}</p>
                )}
                <FieldError state={state} name="clienteId" />
              </div>
              <Field
                label="N° de recibo (opcional)"
                name="numeroRecibo"
                defaultValue={movimiento?.numeroRecibo ?? ""}
                hint="Si todavía no lo tenés, cargalo al conciliar o más adelante."
                state={state}
              />
            </>
          ) : (
            <Field label="N° de orden de pago" name="numeroOrdenPago" defaultValue={movimiento?.numeroOrdenPago ?? ""} state={state} />
          )}
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="observaciones">
          Observaciones <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <textarea
          id="observaciones"
          name="observaciones"
          rows={3}
          defaultValue={movimiento?.observaciones ?? ""}
          className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        />
        <FieldError state={state} name="observaciones" />
      </div>

      <div className="flex flex-wrap gap-2">
        <SubmitButton>{movimiento ? "Guardar cambios" : "Guardar"}</SubmitButton>
        {!movimiento && (
          <SubmitButton variant="outline" name="siguiente" value="1">
            Guardar y cargar otro
          </SubmitButton>
        )}
      </div>
    </ActionForm>
  );
}
