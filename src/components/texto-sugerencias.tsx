"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";

/** Campo de texto libre con sugerencias (reemplaza al <datalist> del navegador). */
export function TextoSugerencias({
  sugerencias,
  ...props
}: Omit<React.ComponentProps<typeof Autocomplete.Input>, "value" | "defaultValue" | "onChange"> & { sugerencias: string[] }) {
  return (
    <Autocomplete.Root items={sugerencias} openOnInputClick>
      <Autocomplete.Input autoComplete="off" {...props} />
      <Autocomplete.Portal>
        <Autocomplete.Positioner align="start" sideOffset={6} collisionPadding={8} className="z-50 data-empty:hidden">
          <Autocomplete.Popup className="max-h-[min(20rem,var(--available-height))] max-w-(--available-width) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl bg-popover p-1.5 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none">
            <Autocomplete.List className="grid gap-0.5">
              {(s: string) => (
                <Autocomplete.Item
                  key={s}
                  value={s}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 outline-none select-none data-highlighted:bg-muted"
                >
                  {s}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
