"use client";

import { useState } from "react";

export type ArbolAccesos = {
  id: number;
  nombre: string;
  cuentas: { id: number; nombre: string; monedas: { id: number; moneda: "ARS" | "USD" }[] }[];
}[];

/**
 * Selector jerárquico sociedad → cuenta → moneda. Envía un campo `acceso`
 * por cada cuenta-moneda marcada.
 */
export function AccesosPicker({ arbol, inicial }: { arbol: ArbolAccesos; inicial: number[] }) {
  const [sel, setSel] = useState(() => new Set(inicial));

  const toggle = (ids: number[], on: boolean) =>
    setSel((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  if (arbol.length === 0) {
    return <p className="text-sm text-muted-foreground">No hay sociedades ni cuentas cargadas todavía.</p>;
  }

  return (
    <div className="grid gap-3">
      {[...sel].map((id) => (
        <input key={id} type="hidden" name="acceso" value={id} />
      ))}
      {arbol.map((s) => {
        const ids = s.cuentas.flatMap((c) => c.monedas.map((m) => m.id));
        const marcados = ids.filter((id) => sel.has(id)).length;
        return (
          <div key={s.id} className="rounded-lg border">
            <label className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2 text-sm font-medium">
              <Check
                checked={ids.length > 0 && marcados === ids.length}
                indeterminate={marcados > 0 && marcados < ids.length}
                disabled={ids.length === 0}
                onChange={(on) => toggle(ids, on)}
              />
              {s.nombre}
              <span className="ml-auto text-xs font-normal text-muted-foreground">
                {marcados}/{ids.length}
              </span>
            </label>
            <ul className="divide-y">
              {s.cuentas.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Sin cuentas</li>}
              {s.cuentas.map((c) => {
                const cids = c.monedas.map((m) => m.id);
                const cm = cids.filter((id) => sel.has(id)).length;
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-sm">
                    <label className="flex min-w-48 flex-1 items-center gap-2">
                      <Check
                        checked={cm === cids.length}
                        indeterminate={cm > 0 && cm < cids.length}
                        onChange={(on) => toggle(cids, on)}
                      />
                      {c.nombre}
                    </label>
                    {c.monedas.map((m) => (
                      <label key={m.id} className="flex items-center gap-1.5 font-mono text-xs">
                        <Check checked={sel.has(m.id)} onChange={(on) => toggle([m.id], on)} />
                        {m.moneda}
                      </label>
                    ))}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function Check({
  checked,
  indeterminate = false,
  disabled,
  onChange,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      className="size-4 accent-primary"
      checked={checked}
      disabled={disabled}
      ref={(el) => {
        if (el) el.indeterminate = indeterminate;
      }}
      onChange={(e) => onChange(e.currentTarget.checked)}
    />
  );
}
