"use client";

import { useState, useSyncExternalStore } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AvisoCritico, FormState } from "@/lib/forms";

/*
 * Confirmación de cambios críticos (ver src/lib/cierre.ts). El servidor
 * responde con `critico` en lugar de hacer el cambio; acá se muestra el diálogo
 * rojo y, solo si la persona tilda que entiende, se reenvía confirmado.
 */

type Pedido = { aviso: AvisoCritico; responder: (acepta: boolean) => void };

let pedido: Pedido | null = null;
const oyentes = new Set<() => void>();
const publicar = (p: Pedido | null) => {
  pedido = p;
  oyentes.forEach((f) => f());
};
const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};

const confirmar = (aviso: AvisoCritico) =>
  new Promise<boolean>((resolve) => {
    pedido?.responder(false); // nunca quedan dos esperando
    publicar({
      aviso,
      responder: (acepta) => {
        publicar(null);
        resolve(acepta);
      },
    });
  });

type Accion = (prev: FormState, fd: FormData) => Promise<FormState>;

/** Envuelve una server action que puede pedir confirmación por tocar un período cerrado. */
export function confirmable(accion: Accion): Accion {
  return async (prev, fd) => {
    const r = await accion(prev, fd);
    if (!r?.critico) return r;
    if (!(await confirmar(r.critico))) return { error: "Cancelaste el cambio: no se modificó nada." };
    fd.set("confirmaCierre", "1");
    return accion(prev, fd);
  };
}

/** Diálogo único de la app: va una sola vez, en el layout. */
export function AvisoCriticoHost() {
  const actual = useSyncExternalStore(suscribir, () => pedido, () => null);
  // Se conserva el último aviso mientras el diálogo se cierra con su animación.
  const [ultimo, setUltimo] = useState<Pedido | null>(null);
  const [entiende, setEntiende] = useState(false);
  if (actual && actual !== ultimo) {
    setUltimo(actual);
    setEntiende(false);
  }
  const aviso = (actual ?? ultimo)?.aviso;

  return (
    <AlertDialog.Root open={!!actual} onOpenChange={(abierto) => !abierto && actual?.responder(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-red-950/60 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 supports-backdrop-filter:backdrop-blur-xs" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-popover text-sm text-popover-foreground shadow-2xl ring-4 ring-red-600 outline-none duration-150 sm:max-w-lg data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none">
          {aviso && (
            <>
              <div className="flex items-start gap-4 bg-red-600 px-6 py-5 text-white">
                <TriangleAlert className="mt-0.5 size-9 shrink-0" aria-hidden />
                <div>
                  <p className="text-sm font-medium text-red-100">Cambio crítico</p>
                  <AlertDialog.Title className="text-xl leading-tight font-semibold text-balance">{aviso.titulo}</AlertDialog.Title>
                </div>
              </div>
              <div className="grid gap-4 px-6 py-5">
                <AlertDialog.Description className="text-base">{aviso.texto}</AlertDialog.Description>
                <ul className="grid gap-2">
                  {aviso.detalles.map((d) => (
                    <li key={d.titulo} className="rounded-lg border border-red-600/40 bg-red-500/10 px-3 py-2">
                      <p className="font-medium">{d.titulo}</p>
                      <p>{d.texto}</p>
                    </li>
                  ))}
                </ul>
                <label className="flex items-start gap-3 rounded-lg border-2 border-red-600 px-3 py-3 font-medium">
                  <input type="checkbox" className="mt-0.5" checked={entiende} onChange={(e) => setEntiende(e.currentTarget.checked)} />
                  {aviso.casilla}
                </label>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <AlertDialog.Close render={<Button type="button" variant="outline" size="lg" />}>Cancelar, no cambiar nada</AlertDialog.Close>
                  <Button
                    type="button"
                    size="lg"
                    disabled={!entiende}
                    onClick={() => actual?.responder(true)}
                    className="bg-red-600 text-white hover:bg-red-700"
                  >
                    {aviso.boton}
                  </Button>
                </div>
              </div>
            </>
          )}
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
