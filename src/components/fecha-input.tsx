"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { acomodarTexto, isoATexto, textoAISO } from "@/lib/fechas";
import { hoyISO } from "@/lib/movimientos/labels";
import { cn } from "@/lib/utils";

/** Evento del DOM que avisa a <FiltrosAuto> que cambió una fecha. */
export const EVENTO_FECHA = "fecha-cambiada";

// El calendario trabaja con fechas locales; la app, con "YYYY-MM-DD".
const aDate = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
};
const aISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// En el servidor useLayoutEffect no corre (y avisa); ahí no hace falta.
const useEfecto = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Campo de fecha: se escribe (dd/mm/aaaa) o se elige en un calendario en
 * español. Envía "YYYY-MM-DD" con su `name`, igual que un input type="date".
 * Se usa controlado (`value` + `onValueChange`) o con `defaultValue`; en ambos
 * casos, si el valor cambia por fuera (p.ej. "Limpiar"), el campo se actualiza.
 */
export function FechaInput({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  min,
  required,
  size = "default",
  className,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
}: {
  id?: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (iso: string) => void;
  /** Primera fecha permitida, "YYYY-MM-DD". */
  min?: string;
  required?: boolean;
  size?: "default" | "sm";
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
}) {
  const externo = value ?? defaultValue ?? "";
  const [iso, setIso] = useState(externo);
  const [texto, setTexto] = useState(isoATexto(externo));
  const [visto, setVisto] = useState(externo);
  const [abierto, setAbierto] = useState(false);
  const [salio, setSalio] = useState(false); // recién al salir del campo se marca el error
  const campo = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const cambioUsuario = useRef(false);

  if (externo !== visto) {
    setVisto(externo);
    // Si es el eco de lo que se acaba de escribir, no se pisa el texto.
    if (externo !== iso) {
      setIso(externo);
      setTexto(isoATexto(externo));
    }
  }

  const error =
    texto && !iso
      ? "La fecha no es válida. Escribila como día/mes/año."
      : iso && min && iso < min
        ? `La fecha no puede ser anterior al ${isoATexto(min)}.`
        : "";

  useEfecto(() => {
    const el = campo.current;
    if (!el) return;
    el.setCustomValidity(error);
    // La validación global revisa el campo con cada `input`: se le avisa que ya está bien.
    if (el.hasAttribute("data-invalido") && el.validity.valid) el.dispatchEvent(new Event("input", { bubbles: true }));
  }, [error, texto]);

  // Después de actualizar el DOM, para que el formulario ya tenga el valor nuevo.
  useEffect(() => {
    if (!cambioUsuario.current) return;
    cambioUsuario.current = false;
    campo.current?.dispatchEvent(new CustomEvent(EVENTO_FECHA, { bubbles: true }));
  }, [iso]);

  const cambiar = (nuevoTexto: string, nuevoIso: string) => {
    setTexto(nuevoTexto);
    if (nuevoIso === iso) return;
    setIso(nuevoIso);
    cambioUsuario.current = true;
    onValueChange?.(nuevoIso);
  };
  const elegir = (nuevo: string) => {
    cambiar(isoATexto(nuevo), nuevo);
    setAbierto(false);
  };
  /** Al salir del campo o dar Enter: 5/3/27 → 05/03/2027. */
  const completar = () => {
    const completo = textoAISO(texto, true);
    if (completo) cambiar(isoATexto(completo), completo);
  };

  const hoy = hoyISO();
  const anioHoy = Number(hoy.slice(0, 4));
  const anio = Number((iso || hoy).slice(0, 4));
  const chico = size === "sm";

  return (
    <Popover.Root open={abierto} onOpenChange={setAbierto}>
      <div className={cn("relative w-full", chico ? "min-w-28" : "min-w-36", className)}>
        <Tooltip texto={error} disabled={!salio || !error} className="block">
          <Input
            ref={campo}
            id={id}
            value={texto}
            onChange={(e) => {
              const t = acomodarTexto(e.currentTarget.value, texto);
              setSalio(false);
              cambiar(t, textoAISO(t));
            }}
            onBlur={() => {
              completar();
              setSalio(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") completar();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setAbierto(true);
              }
            }}
            required={required}
            data-mensaje="Ingresá una fecha."
            placeholder="dd/mm/aaaa"
            inputMode="numeric"
            autoComplete="off"
            aria-label={ariaLabel}
            aria-invalid={ariaInvalid || (salio && !!error) || undefined}
            className={cn("tabular-nums", chico ? "h-7 rounded-md px-2 pr-7 text-xs md:text-xs" : "pr-8")}
          />
        </Tooltip>
        <input type="hidden" name={name} value={iso} />
        <Popover.Trigger
          aria-label="Abrir calendario"
          className={cn(
            "absolute inset-y-0 right-0 flex cursor-pointer items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:text-foreground",
            chico ? "w-7" : "w-8",
          )}
        >
          <CalendarDays className={chico ? "size-3.5" : "size-4"} />
        </Popover.Trigger>
      </div>
      <Popover.Portal>
        <Popover.Positioner anchor={campo} align="start" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup
            ref={popup}
            aria-label="Elegir fecha"
            initialFocus={() => popup.current?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]') ?? true}
            finalFocus={campo}
            // Los eventos de React salen del portal: que el mes y el año no disparen los filtros.
            onChange={(e) => e.stopPropagation()}
            className="origin-(--transform-origin) rounded-xl bg-popover p-3 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none"
          >
            <Calendar
              mode="single"
              required
              selected={iso ? aDate(iso) : undefined}
              onSelect={(d) => elegir(aISO(d))}
              defaultMonth={aDate(iso || (min && min > hoy ? min : hoy))}
              today={aDate(hoy)}
              startMonth={new Date(Math.min(anioHoy - 10, anio), 0)}
              endMonth={new Date(Math.max(anioHoy + 15, anio), 11)}
              disabled={min ? { before: aDate(min) } : undefined}
            />
            <div className="mt-2 flex justify-between border-t pt-2">
              {required ? (
                <span />
              ) : (
                <Button type="button" variant="ghost" size="sm" disabled={!texto} onClick={() => elegir("")}>
                  Borrar
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" disabled={!!min && hoy < min} onClick={() => elegir(hoy)}>
                Hoy
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
