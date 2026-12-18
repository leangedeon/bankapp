"use client";

import { useActionState, useState } from "react";
import { ActionForm, CheckField, Field, FormMessage, SelectField, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { guardarUsuario } from "./actions";
import { AccesosPicker, type ArbolAccesos } from "./accesos-picker";

type Rol = "TESORERO" | "VALIDADOR" | "ADMINISTRADOR";
type Usuario = {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  veTablero: boolean;
  activo: boolean;
  accesos: number[];
};

const DESCRIPCION_ROL: Record<Rol, string> = {
  ADMINISTRADOR: "Acceso total, incluidas todas las sociedades y cuentas, usuarios y auditoría.",
  TESORERO: "Todo excepto usuarios y roles, sobre las cuentas asignadas.",
  VALIDADOR: "Solo controla y acepta los movimientos pendientes de las cuentas asignadas.",
};

export function UsuarioForm({ usuario, arbol, esUnoMismo }: { usuario?: Usuario; arbol: ArbolAccesos; esUnoMismo?: boolean }) {
  const [state, action] = useActionState(guardarUsuario, initialFormState);
  const [rol, setRol] = useState<Rol>(usuario?.rol ?? "TESORERO");

  return (
    <ActionForm action={action} className="grid max-w-3xl gap-6">
      <FormMessage state={state} />
      {usuario && <input type="hidden" name="id" value={usuario.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" name="nombre" defaultValue={usuario?.nombre} required state={state} />
        <Field label="Email" name="email" type="email" defaultValue={usuario?.email} required state={state} />
        {!usuario && (
          <Field
            label="Contraseña inicial"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            hint="Mínimo 10 caracteres. El usuario la puede cambiar desde su perfil."
            state={state}
          />
        )}
      </div>

      <div className="grid gap-2">
        <SelectField
          label="Rol"
          name="rol"
          value={rol}
          onChange={(e) => setRol(e.currentTarget.value as Rol)}
          disabled={esUnoMismo}
          state={state}
          className="max-w-xs"
        >
          <option value="TESORERO">Tesorero</option>
          <option value="VALIDADOR">Validador</option>
          <option value="ADMINISTRADOR">Administrador</option>
        </SelectField>
        {esUnoMismo && <input type="hidden" name="rol" value={rol} />}
        <p className="text-xs text-muted-foreground">{DESCRIPCION_ROL[rol]}</p>
      </div>

      <div className="grid gap-2">
        {rol === "TESORERO" && (
          <CheckField label="Puede ver el tablero de control" name="veTablero" defaultChecked={usuario?.veTablero ?? true} />
        )}
        {usuario && !esUnoMismo && <CheckField label="Usuario activo" name="activo" defaultChecked={usuario.activo} />}
        {esUnoMismo && <input type="hidden" name="activo" value="on" />}
      </div>

      {rol !== "ADMINISTRADOR" && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">Accesos</legend>
          <p className="-mt-1 mb-1 text-xs text-muted-foreground">
            Sociedades, cuentas bancarias y monedas que este usuario puede ver y operar.
          </p>
          <AccesosPicker arbol={arbol} inicial={usuario?.accesos ?? []} />
        </fieldset>
      )}

      <div>
        <SubmitButton>{usuario ? "Guardar cambios" : "Crear usuario"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
