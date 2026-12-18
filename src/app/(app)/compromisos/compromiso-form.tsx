"use client";

import { useActionState, useMemo, useState } from "react";
import { ActionForm, Field, FieldError, FormMessage, SelectField, SubmitButton } from "@/components/form";
import { Label } from "@/components/ui/label";
import { fechasMensuales, MEDIOS_CUOTA, TIPO_COMPROMISO_LABEL } from "@/lib/compromisos/calendario";
import { initialFormState } from "@/lib/forms";
import { hoyISO, MEDIO_LABEL, nombreDiaISO } from "@/lib/movimientos/labels";
import { crear } from "./actions";

type Opcion = { id: number; label: string; moneda?: "ARS" | "USD" };

/** Interpreta el importe igual que el servidor, solo para la vista previa. */
function aNumero(s: string) {
  let t = s.replace(/\s|\$/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function CompromisoForm({ cuentas, contables }: { cuentas: Opcion[]; contables: Opcion[] }) {
  const [state, action] = useActionState(crear, initialFormState);
  const [cuentaId, setCuentaId] = useState(cuentas.length === 1 ? String(cuentas[0].id) : "");
  const [cantidad, setCantidad] = useState("12");
  const [importe, setImporte] = useState("");
  const [primera, setPrimera] = useState(hoyISO());

  const moneda = cuentas.find((c) => String(c.id) === cuentaId)?.moneda;
  const n = Math.min(Math.max(Number(cantidad) || 0, 0), 600);
  const fechas = useMemo(() => fechasMensuales(primera, n), [primera, n]);
  const imp = aNumero(importe);
  const fmt = (v: number) => v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <ActionForm action={action} className="grid max-w-3xl content-start gap-5">
        <FormMessage state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Tipo" name="tipo" defaultValue="PRESTAMO" state={state}>
            {Object.entries(TIPO_COMPROMISO_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </SelectField>
          <SelectField label="Sentido" name="tipoMovimiento" defaultValue="EGRESO" state={state}>
            <option value="EGRESO">Egreso (pagamos)</option>
            <option value="INGRESO">Ingreso (cobramos)</option>
          </SelectField>
        </div>
        <Field label="Descripción" name="descripcion" placeholder="Préstamo Banco Galicia N° 1234" required state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Cuenta" name="cuentaMonedaId" value={cuentaId} onChange={(e) => setCuentaId(e.currentTarget.value)} required state={state}>
            <option value="">Elegí una cuenta…</option>
            {cuentas.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </SelectField>
          <SelectField label="Cuenta contable" name="cuentaContableId" defaultValue="" required state={state}>
            <option value="">Elegí una cuenta contable…</option>
            {contables.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </SelectField>
          <SelectField label="Medio de pago de las cuotas" name="medioPago" defaultValue="DEBITO_AUTOMATICO" state={state}>
            {MEDIOS_CUOTA.map((m) => (
              <option key={m} value={m}>{MEDIO_LABEL[m]}</option>
            ))}
          </SelectField>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Cantidad de cuotas"
            name="cantidadCuotas"
            type="number"
            min={1}
            max={600}
            value={cantidad}
            onChange={(e) => setCantidad(e.currentTarget.value)}
            required
            state={state}
          />
          <Field
            label={`Importe de cuota${moneda ? ` (${moneda})` : ""}`}
            name="importeCuota"
            inputMode="decimal"
            placeholder="0,00"
            value={importe}
            onChange={(e) => setImporte(e.currentTarget.value)}
            required
            state={state}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="fechaPrimera">
              Primera cuota <span className="font-normal text-muted-foreground">{nombreDiaISO(primera)}</span>
            </Label>
            <input
              id="fechaPrimera"
              name="fechaPrimera"
              type="date"
              value={primera}
              onChange={(e) => setPrimera(e.currentTarget.value)}
              required
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            />
            <FieldError state={state} name="fechaPrimera" />
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">
          Las cuotas se generan mensualmente. Después podés ajustar la fecha y el importe de cada una.
        </p>
        <div className="grid gap-1.5">
          <Label htmlFor="observaciones">
            Observaciones <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <textarea
            id="observaciones"
            name="observaciones"
            rows={2}
            className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </div>
        <div>
          <SubmitButton>Crear y generar cuotas</SubmitButton>
        </div>
      </ActionForm>

      <aside className="rounded-xl border p-4 xl:sticky xl:top-6 xl:self-start">
        <h2 className="font-medium">Vista previa</h2>
        {fechas.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Completá cantidad y fecha de la primera cuota.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              {fechas.length} cuota(s) · {fechas[0].split("-").reverse().join("/")} a {fechas.at(-1)!.split("-").reverse().join("/")}
              {imp && (
                <>
                  <br />
                  Total: <span className="font-medium text-foreground">{moneda === "USD" ? "US$" : "$"} {fmt(imp * fechas.length)}</span>
                </>
              )}
            </p>
            <ol className="mt-3 max-h-96 divide-y overflow-y-auto rounded-lg border text-sm">
              {fechas.map((f, i) => (
                <li key={f + i} className="flex justify-between gap-2 px-3 py-1.5">
                  <span className="text-muted-foreground">{i + 1}</span>
                  <span className="flex-1">{f.split("-").reverse().join("/")}</span>
                  <span className="tabular-nums">{imp ? fmt(imp) : "—"}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </aside>
    </div>
  );
}
