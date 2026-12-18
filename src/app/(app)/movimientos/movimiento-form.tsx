"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ActionForm, Field, FieldError, FormMessage, SelectField, SubmitButton } from "@/components/form";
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
  codigoCliente: number | null;
  numeroRecibo: string | null;
  numeroOrdenPago: string | null;
  observaciones: string | null;
};

type Opcion = { id: number; label: string; moneda?: "ARS" | "USD" };

// Campos que se limpian al "guardar y cargar otro" (se conservan cuenta, fecha, tipo, medio y cuenta contable).
const LIMPIAR_AL_SEGUIR = ["importe", "detalle", "numeroCheque", "codigoCliente", "numeroRecibo", "numeroOrdenPago", "observaciones"];

export function MovimientoForm({
  cuentas,
  contables,
  movimiento,
}: {
  cuentas: Opcion[];
  contables: Opcion[];
  movimiento?: MovimientoFormData;
}) {
  const [state, action] = useActionState(guardarMovimiento, initialFormState);
  const ref = useRef<HTMLFormElement>(null);
  const [tipo, setTipo] = useState(movimiento?.tipo ?? "EGRESO");
  const [medio, setMedio] = useState<MedioPago>(movimiento?.medioPago ?? "TRANSFERENCIA");
  const [cuentaId, setCuentaId] = useState(String(movimiento?.cuentaMonedaId ?? (cuentas.length === 1 ? cuentas[0].id : "")));
  const [fecha, setFecha] = useState(movimiento?.fecha ?? hoyISO());

  const aprobado = movimiento?.estadoControl === "APROBADO";
  const moneda = cuentas.find((c) => String(c.id) === cuentaId)?.moneda;
  const conComprobante = !MEDIOS_SIN_COMPROBANTE.includes(medio);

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
        <SelectField label="Cuenta" name="cuentaMonedaId" value={cuentaId} onChange={(e) => setCuentaId(e.currentTarget.value)} required state={state}>
          <option value="">Elegí una cuenta…</option>
          {cuentas.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </SelectField>
        <SelectField label="Cuenta contable" name="cuentaContableId" defaultValue={movimiento?.cuentaContableId ?? ""} required state={state}>
          <option value="">Elegí una cuenta contable…</option>
          {contables.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </SelectField>

        <div className="grid gap-1.5">
          <Label htmlFor="fecha">
            Fecha <span className="font-normal text-muted-foreground">{nombreDiaISO(fecha)}</span>
          </Label>
          <input
            id="fecha"
            name="fecha"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.currentTarget.value)}
            required
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
          <FieldError state={state} name="fecha" />
        </div>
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
        <SelectField label="Medio de pago" name="medioPago" value={medio} onChange={(e) => setMedio(e.currentTarget.value as MedioPago)} state={state}>
          {Object.entries(MEDIO_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </SelectField>
        {medio === "CHEQUE" && (
          <SelectField label="Tipo de cheque" name="chequeTipo" defaultValue={movimiento?.chequeTipo ?? ""} state={state}>
            <option value="">Elegí…</option>
            {Object.entries(CHEQUE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </SelectField>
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
              <Field
                label="Fecha de pago efectiva"
                name="fechaPagoEfectiva"
                type="date"
                defaultValue={movimiento.fechaPagoEfectiva}
                hint="Ajustala para que coincida con el extracto bancario."
                state={state}
              />
            </>
          ) : (
            <Field
              label="Fecha de pago"
              name="fechaPago"
              type="date"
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
              <Field label="Código de cliente" name="codigoCliente" defaultValue={movimiento?.codigoCliente ?? ""} inputMode="numeric" state={state} />
              <Field label="N° de recibo" name="numeroRecibo" defaultValue={movimiento?.numeroRecibo ?? ""} state={state} />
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
