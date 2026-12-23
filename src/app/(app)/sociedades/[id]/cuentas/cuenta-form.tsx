"use client";

import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { ActionForm, CheckField, FechaField, Field, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { guardarCuenta } from "../../actions";

type MonedaDatos = { habilitada: boolean; saldoInicial: string; fechaSaldoInicial: string };
type Cuenta = {
  id: number;
  banco: string;
  numero: string;
  cbu: string | null;
  alias: string | null;
  activa: boolean;
  monedas: { ARS: MonedaDatos; USD: MonedaDatos };
};

const hoy = () => new Date().toISOString().slice(0, 10);

export function CuentaForm({ sociedadId, cuenta }: { sociedadId: number; cuenta?: Cuenta }) {
  const [state, action] = useActionState(confirmable(guardarCuenta), initialFormState);
  return (
    <ActionForm action={action} className="grid max-w-2xl gap-6">
      <FormMessage state={state} />
      <input type="hidden" name="sociedadId" value={sociedadId} />
      {cuenta && <input type="hidden" name="id" value={cuenta.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Banco" name="banco" defaultValue={cuenta?.banco} required state={state} />
        <Field label="Número de cuenta" name="numero" defaultValue={cuenta?.numero} required state={state} />
        <Field label="CBU" name="cbu" defaultValue={cuenta?.cbu ?? ""} inputMode="numeric" state={state} />
        <Field label="Alias" name="alias" defaultValue={cuenta?.alias ?? ""} state={state} />
      </div>
      {cuenta && <CheckField label="Cuenta activa" name="activa" defaultChecked={cuenta.activa} />}

      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium">Monedas</legend>
        <p className="-mt-1 text-xs text-muted-foreground">
          El saldo inicial es el saldo real de la cuenta a la fecha indicada; los movimientos se suman desde ahí.
        </p>
        <MonedaBloque moneda="ARS" titulo="Pesos" datos={cuenta?.monedas.ARS} state={state} defaultOn={!cuenta} />
        <MonedaBloque moneda="USD" titulo="Dólares" datos={cuenta?.monedas.USD} state={state} defaultOn={false} />
      </fieldset>

      <div>
        <SubmitButton>{cuenta ? "Guardar cambios" : "Crear cuenta"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

function MonedaBloque({
  moneda,
  titulo,
  datos,
  state,
  defaultOn,
}: {
  moneda: "ARS" | "USD";
  titulo: string;
  datos?: MonedaDatos;
  state: typeof initialFormState;
  defaultOn: boolean;
}) {
  const [on, setOn] = useState(datos?.habilitada ?? defaultOn);
  return (
    <div className="rounded-lg border p-4">
      <CheckField
        label={`${titulo} (${moneda})`}
        name={`${moneda}.habilitada`}
        checked={on}
        onChange={(e) => setOn(e.currentTarget.checked)}
        className="font-medium"
      />
      {on && (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field
            label="Saldo inicial"
            name={`${moneda}.saldoInicial`}
            defaultValue={datos?.saldoInicial ?? "0,00"}
            inputMode="decimal"
            state={state}
          />
          <FechaField
            label="Fecha del saldo inicial"
            name={`${moneda}.fechaSaldoInicial`}
            defaultValue={datos?.fechaSaldoInicial || hoy()}
            required
            state={state}
          />
        </div>
      )}
    </div>
  );
}
