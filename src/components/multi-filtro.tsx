"use client";

import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";

/*
 * Lista desplegable con casillas (selección múltiple), dentro de un <FiltrosAuto>.
 * No se aplica al tildar: se elige y se confirma con "Aplicar" (envía el
 * formulario). "Cancelar", Escape o un clic afuera vuelven a lo que estaba
 * aplicado y cierran la lista. Se envía como `name` repetido.
 */
/** Deja las casillas como estaban aplicadas y cierra la lista. */
function volverAlAplicado(d: HTMLDetailsElement | null) {
  if (!d) return;
  for (const c of d.querySelectorAll<HTMLInputElement>("input[type=checkbox]")) c.checked = c.defaultChecked;
  d.open = false;
}

export function MultiFiltro({
  name,
  label,
  todos,
  opciones,
  elegidos,
  className,
}: {
  name: string;
  label: string;
  todos: string;
  opciones: { grupo?: string; items: { id: number; label: string }[] }[];
  elegidos: number[];
  className: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const total = opciones.reduce((n, g) => n + g.items.length, 0);
  const resumen =
    elegidos.length === 0
      ? todos
      : elegidos.length === 1
        ? (opciones.flatMap((g) => g.items).find((i) => i.id === elegidos[0])?.label ?? "1 elegida")
        : `${elegidos.length} de ${total}`;

  const cancelar = () => volverAlAplicado(ref.current);

  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) volverAlAplicado(ref.current);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, []);

  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-sm leading-none font-medium">{label}</span>
      <details
        ref={ref}
        data-manual
        className="group relative"
        onKeyDown={(e) => {
          if (e.key === "Escape" && ref.current?.open) {
            e.preventDefault();
            cancelar();
            ref.current.querySelector("summary")?.focus();
          }
        }}
      >
        <summary className={`${className} flex min-w-44 max-w-72 list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden`}>
          <span className="truncate">{resumen}</span>
          <ChevronDown className="size-3.5 shrink-0 opacity-60 transition-transform group-open:rotate-180" />
        </summary>
        <div className="absolute z-20 mt-1 grid w-max max-w-[min(24rem,calc(100vw-2rem))] min-w-full rounded-xl bg-popover text-sm shadow-lg ring-1 ring-foreground/10">
          <div className="grid max-h-72 gap-2 overflow-auto p-2">
            {opciones.map((g) => (
              <div key={g.grupo ?? "-"} className="grid gap-0.5">
                {g.grupo && <p className="px-1.5 pt-1 text-xs font-medium text-muted-foreground">{g.grupo}</p>}
                {g.items.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-accent">
                    <input type="checkbox" name={name} value={o.id} defaultChecked={elegidos.includes(o.id)} className="size-4 accent-primary" />
                    <span className="truncate">{o.label}</span>
                  </label>
                ))}
              </div>
            ))}
            {total === 0 && <p className="px-1.5 py-1 text-muted-foreground">No hay opciones.</p>}
          </div>
          <div className="flex justify-end gap-2 border-t p-2">
            <button type="button" onClick={cancelar} className="h-7 rounded-md border px-2.5 text-xs font-medium hover:bg-muted">
              Cancelar
            </button>
            <button
              type="submit"
              onClick={() => ref.current && (ref.current.open = false)}
              className="h-7 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Aplicar
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
