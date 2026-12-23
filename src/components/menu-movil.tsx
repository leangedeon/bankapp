"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoLink } from "@/components/marca";

/**
 * Barra superior para pantallas chicas: botón de menú que abre el lateral
 * (el mismo contenido del sidebar de escritorio) como un panel deslizable.
 */
export function MenuMovil({ children }: { children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [abierto]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:hidden print:hidden">
        <button
          type="button"
          aria-label="Abrir menú"
          aria-expanded={abierto}
          onClick={() => setAbierto(true)}
          className="-ml-2 inline-flex size-9 items-center justify-center rounded-md hover:bg-accent"
        >
          <Menu className="size-5" />
        </button>
        <LogoLink />
      </header>

      <div className={cn("fixed inset-0 z-40 md:hidden print:hidden", !abierto && "pointer-events-none")} aria-hidden={!abierto}>
        <div
          className={cn("absolute inset-0 bg-black/40 transition-opacity duration-200", abierto ? "opacity-100" : "opacity-0")}
          onClick={() => setAbierto(false)}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Menú"
          inert={!abierto}
          // Al tocar cualquier link del menú, se cierra.
          onClick={(e) => (e.target as HTMLElement).closest("a") && setAbierto(false)}
          className={cn(
            "absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto border-r bg-background p-4 shadow-xl transition-transform duration-200 ease-out",
            abierto ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between">
            <LogoLink className="px-2" />
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setAbierto(false)}
              className="inline-flex size-9 items-center justify-center rounded-md hover:bg-accent"
            >
              <X className="size-5" />
            </button>
          </div>
          {children}
        </aside>
      </div>
    </>
  );
}
