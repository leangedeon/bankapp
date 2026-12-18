"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Buscador que filtra mientras se escribe: actualiza el parámetro de la URL
 * (con una pequeña espera) y la página se vuelve a renderizar en el servidor.
 * Conserva los demás filtros y vuelve a la primera página.
 * Sigue funcionando dentro de un <form method="get"> (Enter) y sin JS.
 */
export function Buscador({
  name = "q",
  defaultValue = "",
  placeholder,
  id,
  className,
  espera = 300,
}: {
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  id?: string;
  className?: string;
  espera?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [valor, setValor] = useState(defaultValue);
  // Si la URL cambia por fuera (p.ej. "Limpiar"), el campo se sincroniza;
  // los cambios que hace el propio buscador no pisan lo que se está escribiendo.
  const actual = params.get(name) ?? "";
  const [vista, setVista] = useState(actual);
  const [enviado, setEnviado] = useState(actual);
  if (actual !== vista) {
    setVista(actual);
    if (actual !== enviado) {
      setEnviado(actual);
      setValor(actual);
    }
  }
  const [pendiente, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const aplicar = (texto: string) => {
    const u = new URLSearchParams(params.toString());
    if (texto.trim()) u.set(name, texto.trim());
    else u.delete(name);
    u.delete("pagina");
    setEnviado(texto.trim());
    const qs = u.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const cambiar = (texto: string, inmediato = false) => {
    setValor(texto);
    clearTimeout(timer.current);
    if (inmediato) aplicar(texto);
    else timer.current = setTimeout(() => aplicar(texto), espera);
  };

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        name={name}
        type="search"
        value={valor}
        onChange={(e) => cambiar(e.currentTarget.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent py-1 pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {pendiente ? (
        <Loader2 className="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Buscando" />
      ) : (
        valor && (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onClick={() => cambiar("", true)}
            className="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )
      )}
    </div>
  );
}
