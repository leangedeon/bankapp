"use client";

import { useRef, useState } from "react";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type OpcionSelector = { id: number | string; label: string; disabled?: boolean };

/**
 * Lista desplegable con el estilo de la app (reemplaza al menú del sistema).
 *
 * Detrás hay un <select> nativo oculto con el mismo valor: es el que viaja en
 * el formulario, dispara `onChange`, aplica los filtros y pasa por la
 * validación, así que se usa igual que un select común. También le da el ancho
 * al campo (el de la opción más larga), para que no cambie al elegir.
 */
export function Selector({
  id,
  name,
  value,
  defaultValue,
  onChange,
  vacio,
  opciones,
  required,
  disabled,
  size = "default",
  className,
  triggerClassName,
  "aria-label": ariaLabel,
}: {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  /** Texto de la opción sin valor ("Todas", "Elegí una cuenta…"). */
  vacio?: string;
  opciones: readonly OpcionSelector[];
  required?: boolean;
  disabled?: boolean;
  size?: "default" | "sm";
  className?: string;
  triggerClassName?: string;
  "aria-label"?: string;
}) {
  const externo = String(value ?? defaultValue ?? "");
  const [elegido, setElegido] = useState(externo);
  const [visto, setVisto] = useState(externo);
  const nativo = useRef<HTMLSelectElement>(null);

  // Si el valor cambia por fuera (p.ej. "Limpiar"), el campo se actualiza.
  if (externo !== visto) {
    setVisto(externo);
    setElegido(externo);
  }

  const todas: OpcionSelector[] = vacio === undefined ? [...opciones] : [{ id: "", label: vacio }, ...opciones];
  // Como un select nativo: si el valor no está en la lista, vale la primera opción.
  const actual = todas.find((o) => String(o.id) === elegido) ?? todas[0];
  const valor = actual ? String(actual.id) : "";
  // En un campo obligatorio, la opción vacía es solo la indicación.
  const visibles = required ? todas.filter((o) => o.id !== "") : todas;
  const chico = size === "sm";

  const elegir = (nuevo: string | null) => {
    const el = nativo.current;
    if (!el || nuevo === null || nuevo === valor) return;
    el.value = nuevo;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  return (
    <div className={cn("group/selector grid max-w-full min-w-0 grid-cols-[minmax(0,1fr)] *:[grid-area:1/1]", className)}>
      <Select.Root value={valor} onValueChange={elegir} disabled={disabled} modal={false}>
        <Select.Trigger
          id={id}
          aria-label={ariaLabel}
          data-slot="selector"
          className={cn(
            "flex w-full min-w-0 items-center justify-between gap-2 border border-input bg-transparent text-left outline-none transition-colors hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 group-has-data-invalido/selector:border-destructive! group-has-data-invalido/selector:ring-3 group-has-data-invalido/selector:ring-destructive/20! dark:bg-input/30",
            chico ? "h-7 rounded-md px-2 text-xs" : "h-8 rounded-lg px-2.5 text-sm",
            required && !valor && "text-muted-foreground",
            triggerClassName,
          )}
        >
          <span className="truncate">{actual?.label}</span>
          <ChevronDown className="size-3.5 shrink-0 opacity-60 transition-transform group-has-aria-expanded/selector:rotate-180 motion-reduce:transition-none" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false} align="start" sideOffset={6} collisionPadding={8} className="z-50">
            <Select.Popup className="max-h-[min(20rem,var(--available-height))] max-w-(--available-width) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl bg-popover p-1.5 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none">
              <Select.List className="grid gap-0.5">
                {visibles.map((o) => (
                  <Select.Item
                    key={o.id}
                    value={String(o.id)}
                    disabled={o.disabled}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-40 data-highlighted:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:data-highlighted:bg-primary"
                  >
                    <Select.ItemText>{o.label}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check className="size-3.5" />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
                {visibles.length === 0 && <p className="px-2.5 py-1.5 text-muted-foreground">No hay opciones.</p>}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      <select
        ref={nativo}
        name={name}
        value={valor}
        onChange={(e) => {
          setElegido(e.currentTarget.value);
          onChange?.(e);
        }}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        data-foco-delegado // el foco de la validación va al botón visible
        className={cn("pointer-events-none w-full opacity-0", chico ? "h-7 px-2 pr-6 text-xs" : "h-8 px-2.5 pr-7 text-sm")}
      >
        {todas.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
