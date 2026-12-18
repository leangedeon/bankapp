"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Copia el texto. navigator.clipboard solo existe en HTTPS o localhost; si no está, usa el método clásico. */
async function copiar(texto: string) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Sin permiso: se intenta con el método clásico.
    }
  }
  const foco = document.activeElement;
  const area = document.createElement("textarea");
  area.value = texto;
  area.readOnly = true;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    if (foco instanceof HTMLElement) foco.focus();
  }
}

/** Ruta en formato código con botón para copiarla. */
export function CopiarRuta({ ruta }: { ruta: string }) {
  const [estado, setEstado] = useState<"copiada" | "error" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function onClick() {
    setEstado((await copiar(ruta)) ? "copiada" : "error");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setEstado(null), 2000);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 rounded-md bg-muted px-2 py-1 font-mono text-sm break-all">{ruta}</code>
      <Button type="button" variant="outline" size="sm" onClick={onClick} aria-label="Copiar ruta">
        {estado === "copiada" ? <Check /> : <Copy />}
        {estado === "copiada" ? "Copiada" : "Copiar"}
      </Button>
      <span role="status" className={estado === "error" ? "text-xs text-red-700 dark:text-red-400" : "sr-only"}>
        {estado === "error" ? "No se pudo copiar. Seleccioná la ruta y copiala a mano." : estado === "copiada" ? "Ruta copiada" : ""}
      </span>
    </div>
  );
}
