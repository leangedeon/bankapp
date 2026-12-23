"use client";

import { useEffect, useRef, useState } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { crearCliente } from "@/app/(app)/clientes/actions";
import { EVENTO_FECHA } from "@/components/fecha-input";
import { claveCliente } from "@/lib/clientes-clave";
import { cn } from "@/lib/utils";

export type ClienteOpcion = { id: number; nombre: string };
const NUEVO = -1; // opción "Crear …": todavía no existe

/**
 * Campo para elegir un cliente escribiendo su nombre o crearlo ahí mismo. La
 * búsqueda ignora acentos, mayúsculas y signos, y la opción de crear solo
 * aparece si no hay uno igual. Envía el id del cliente con su `name`.
 */
export function ClienteCombo({
  clientes,
  id,
  name = "clienteId",
  inicial = null,
  creable = true,
  required,
  size = "default",
  placeholder = "Escribí el nombre del cliente…",
  autoFocus,
  className,
  "aria-invalid": invalido,
}: {
  clientes: ClienteOpcion[];
  id?: string;
  name?: string;
  inicial?: ClienteOpcion | null;
  /** false en los filtros: ahí solo se elige. */
  creable?: boolean;
  required?: boolean;
  size?: "default" | "sm";
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
}) {
  const [creados, setCreados] = useState<ClienteOpcion[]>([]);
  const [valor, setValor] = useState<ClienteOpcion | null>(inicial);
  const [texto, setTexto] = useState(inicial?.nombre ?? "");
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chico = size === "sm";
  const oculto = useRef<HTMLInputElement>(null);
  const cambioUsuario = useRef(false);

  const todos = [...clientes, ...creados.filter((c) => !clientes.some((x) => x.id === c.id))];
  const buscado = claveCliente(texto);
  const palabras = texto.split(/\s+/).map(claveCliente).filter(Boolean); // "almacen trebol" encuentra "Almacén El Trébol"
  const sinFiltrar = !buscado || (valor !== null && texto === valor.nombre); // recién abierto: se ven todos
  const visibles = sinFiltrar ? todos : todos.filter((c) => palabras.every((w) => claveCliente(c.nombre).includes(w)));
  const ofreceCrear = creable && !!buscado && !todos.some((c) => claveCliente(c.nombre) === buscado);
  const opciones = ofreceCrear ? [...visibles, { id: NUEVO, nombre: texto.trim().replace(/\s+/g, " ") }] : visibles;

  const elegir = (c: ClienteOpcion | null) => {
    setValor(c);
    setTexto(c?.nombre ?? "");
    cambioUsuario.current = true;
  };

  // Avisa a <FiltrosAuto>, después de actualizar el DOM, para que el formulario ya tenga el valor nuevo.
  useEffect(() => {
    if (!cambioUsuario.current) return;
    cambioUsuario.current = false;
    oculto.current?.dispatchEvent(new CustomEvent(EVENTO_FECHA, { bubbles: true }));
  }, [valor]);

  const alElegir = async (c: ClienteOpcion | null) => {
    setError(null);
    if (c?.id !== NUEVO) return elegir(c);
    setTexto(c.nombre);
    setCreando(true);
    try {
      const r = await crearCliente(c.nombre);
      if (r.cliente) {
        setCreados((prev) => [...prev, r.cliente!]);
        elegir(r.cliente);
      } else setError(r.error ?? "No se pudo crear el cliente.");
    } catch {
      setError("No se pudo crear el cliente. Probá de nuevo.");
    } finally {
      setCreando(false);
    }
  };

  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      <Combobox.Root<ClienteOpcion>
        items={opciones}
        filteredItems={opciones}
        value={valor}
        onValueChange={(c) => void alElegir(c)}
        inputValue={texto}
        onInputValueChange={(t, d) => {
          if (d.reason === "item-press") return; // lo resuelve alElegir
          setTexto(t);
        }}
        onOpenChange={(abierto) => {
          // Al salir sin elegir, el texto vuelve a ser el del cliente elegido (o queda para corregirlo).
          if (!abierto && valor) setTexto(valor.nombre);
        }}
        itemToStringLabel={(c) => c.nombre}
        isItemEqualToValue={(a, b) => a.id === b.id}
        autoHighlight
        disabled={creando}
      >
        <div className="relative">
          <Combobox.Input
            id={id}
            placeholder={placeholder}
            required={required}
            autoFocus={autoFocus}
            aria-invalid={invalido || !!error || undefined}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} // Enter elige, no envía el formulario
            className={cn(
              "w-full min-w-0 border border-input bg-transparent pr-14 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30",
              chico ? "h-7 rounded-md px-2 text-xs" : "h-8 rounded-lg px-2.5 text-sm",
            )}
          />
          <div className="absolute inset-y-0 right-1 flex items-center text-muted-foreground">
            {valor && (
              <Combobox.Clear aria-label="Quitar cliente" className="flex size-6 items-center justify-center rounded hover:text-foreground">
                <X className="size-3.5" />
              </Combobox.Clear>
            )}
            <Combobox.Trigger aria-label="Ver clientes" className="flex size-6 items-center justify-center rounded hover:text-foreground">
              <ChevronDown className="size-3.5" />
            </Combobox.Trigger>
          </div>
        </div>
        <Combobox.Portal>
          <Combobox.Positioner align="start" sideOffset={6} collisionPadding={8} className="z-50">
            <Combobox.Popup className="max-h-[min(20rem,var(--available-height))] max-w-(--available-width) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl bg-popover p-1.5 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none">
              <Combobox.Empty className="px-2.5 py-1.5 text-muted-foreground empty:hidden">
                {creable ? "Escribí un nombre para crear el primer cliente." : "No hay clientes con ese nombre."}
              </Combobox.Empty>
              <Combobox.List className="grid gap-0.5">
                {(c: ClienteOpcion) => (
                  <Combobox.Item
                    key={c.id}
                    value={c}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 outline-none select-none data-highlighted:bg-muted"
                  >
                    {c.id === NUEVO ? (
                      <span className="flex items-center gap-1.5 font-medium">
                        <Plus className="size-3.5" /> Crear «{c.nombre}»
                      </span>
                    ) : (
                      c.nombre
                    )}
                    <Combobox.ItemIndicator>
                      <Check className="size-3.5" />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      <input ref={oculto} type="hidden" name={name} value={valor?.id ?? ""} />
      {creando && <p role="status" className="text-xs text-muted-foreground">Creando cliente…</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/** Filtro por cliente para <FiltrosAuto>: al elegir, aplica el formulario. */
export function ClienteFiltro({ clientes, valor }: { clientes: ClienteOpcion[]; valor: ClienteOpcion | null }) {
  // La clave vuelve a montar el campo cuando el valor cambia por fuera ("Limpiar").
  return (
    <ClienteCombo key={valor?.id ?? 0} id="cliente" name="cliente" clientes={clientes} inicial={valor} creable={false} placeholder="Todos" className="w-56" />
  );
}
