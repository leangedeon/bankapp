"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { EVENTO_FECHA } from "@/components/fecha-input";
import { cn } from "@/lib/utils";

/**
 * Formulario GET de filtros que se aplica solo: al cambiar un select, una
 * fecha o un checkbox, actualiza la URL con los valores del formulario (igual
 * que si se enviara) y vuelve a la primera página. Los campos de texto los
 * maneja el <Buscador>, que filtra mientras se escribe. Sin JS, el formulario
 * sigue funcionando con su botón. Los grupos marcados con `data-manual` no se
 * aplican al cambiar sino al enviar el formulario (su botón "Aplicar").
 */
export function FiltrosAuto({ className, children }: { className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendiente, startTransition] = useTransition();

  const ref = useRef<HTMLFormElement>(null);

  const aplicar = (form: HTMLFormElement) => {
    // p.ej. una fecha obligatoria a medio escribir. Se revisa sin checkValidity()
    // para no disparar los mensajes de error mientras se edita.
    const campos = Array.from(form.elements) as HTMLInputElement[];
    if (!campos.every((el) => !el.validity || el.validity.valid)) return;
    const u = new URLSearchParams();
    for (const [k, v] of new FormData(form)) {
      if (typeof v === "string" && v.trim() && k !== "pagina") u.append(k, v.trim());
    }
    const qs = u.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Los campos de fecha avisan con un evento propio cuando la fecha está completa.
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    const alCambiar = () => aplicar(form);
    form.addEventListener(EVENTO_FECHA, alCambiar);
    return () => form.removeEventListener(EVENTO_FECHA, alCambiar);
  });

  return (
    <form
      ref={ref}
      method="get"
      data-filtros
      aria-busy={pendiente}
      className={cn(className, pendiente && "[&_[data-slot=selector]]:opacity-70")}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.type === "search" || t.type === "text") return;
        // Los filtros con botón "Aplicar" (data-manual) se aplican al confirmar, no al tildar.
        if (t.closest?.("[data-manual]")) return;
        aplicar(e.currentTarget);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        aplicar(e.currentTarget);
      }}
    >
      {children}
    </form>
  );
}
