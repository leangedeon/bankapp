"use client";

import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import type { ClienteOpcion } from "@/components/cliente-field";
import { TablaExportable } from "@/components/exportar";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Selector } from "@/components/selector";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/forms";
import { MEDIO_LABEL } from "@/lib/movimientos/labels";
import { cn } from "@/lib/utils";
import { confirmar, operarLote } from "../actions";
import { ESTADO_IMPORT, LineaFila, type EstadoImport, type LineaVista } from "./linea-fila";

type Filtro = "todas" | EstadoImport["tipo"];

const inputCls =
  "h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * Lista de líneas del extracto con selección múltiple.
 * - En revisión: se eligen las líneas a confirmar (por defecto todas menos
 *   las duplicadas); las no elegidas quedan ignoradas.
 * - Confirmado: sobre las seleccionadas se puede confirmar la conciliación
 *   propuesta, crear movimientos o ignorarlas.
 */
export function LineasLista({
  lineas,
  extractoId,
  revision,
  validacionOk,
  contables,
  clientes,
}: {
  lineas: LineaVista[];
  extractoId: number;
  revision: boolean;
  validacionOk: boolean;
  contables: { id: number; label: string }[];
  clientes: ClienteOpcion[];
}) {
  const seleccionables = lineas.filter((l) => !l.movimiento);
  const [seleccion, setSel] = useState<Set<number>>(
    () => new Set(revision ? lineas.filter((l) => l.estadoImport?.tipo !== "duplicada").map((l) => l.id) : []),
  );
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [modo, setModo] = useState<"crear" | "ignorar" | "eliminar" | null>(null);
  const [forzar, setForzar] = useState(false);
  const [stLote, accionLote] = useActionState(async (p: Parameters<typeof operarLote>[0], fd: FormData) => {
    const r = await confirmable(operarLote)(p, fd);
    if (r.ok) {
      setSel(new Set());
      setModo(null);
    }
    return r;
  }, initialFormState);
  const [stConf, accionConf] = useActionState(confirmar, initialFormState);

  // Solo cuentan las seleccionadas que siguen siendo seleccionables.
  const sel = seleccionables.filter((l) => seleccion.has(l.id));
  const pendientesSel = sel.filter((l) => !l.ignorada);
  const ignoradasSel = sel.filter((l) => l.ignorada);
  const visibles = lineas.filter((l) => filtro === "todas" || l.estadoImport?.tipo === filtro);
  const conteo = (t: EstadoImport["tipo"]) => lineas.filter((l) => l.estadoImport?.tipo === t).length;
  const hayEstados = lineas.some((l) => l.estadoImport);

  const set = (ids: number[], on: boolean) =>
    setSel((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const visiblesSel = visibles.filter((l) => !l.movimiento);
  const todasVisibles = visiblesSel.length > 0 && visiblesSel.every((l) => seleccion.has(l.id));
  const ocultos = (ids: number[]) => ids.map((id) => <input key={id} type="hidden" name="lineaId" value={id} />);

  return (
    <div className="grid gap-3">
      {/* Filtro por estado de importación */}
      {hayEstados && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm print:hidden">
          <span className="mr-1 text-xs text-muted-foreground">Mostrar:</span>
          {(["todas", "ok", "duplicada", "revisar"] as const).map((f) => {
            const n = f === "todas" ? lineas.length : conteo(f);
            if (f !== "todas" && n === 0) return null;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFiltro(f)}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs",
                  filtro === f ? "border-primary bg-primary text-primary-foreground" : f === "todas" ? "hover:bg-muted" : cn(ESTADO_IMPORT[f].cls, "border-transparent hover:opacity-80"),
                )}
              >
                {f === "todas" ? "Todas" : ESTADO_IMPORT[f].label} ({n})
              </button>
            );
          })}
        </div>
      )}

      <FormMessage state={revision ? stConf : stLote} />

      {/* Barra de selección y acciones */}
      {seleccionables.length > 0 && (
        <div className="sticky top-0 z-10 grid gap-2 print:hidden rounded-lg border bg-background/95 px-3 py-2.5 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 cursor-pointer accent-primary"
                checked={todasVisibles}
                onChange={(e) => set(visiblesSel.map((l) => l.id), e.currentTarget.checked)}
              />
              Seleccionar {filtro === "todas" ? "todas" : "las visibles"}
            </label>
            {conteo("ok") > 0 && (
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                onClick={() => setSel(new Set(seleccionables.filter((l) => l.estadoImport?.tipo === "ok").map((l) => l.id)))}
              >
                Solo las OK
              </button>
            )}
            <span className="text-sm text-muted-foreground">
              {sel.length} de {seleccionables.length} seleccionada(s)
            </span>

            {revision ? (
              <ActionForm action={accionConf} className="ml-auto flex flex-wrap items-center gap-3">
                <input type="hidden" name="id" value={extractoId} />
                <input type="hidden" name="parcial" value="1" />
                {ocultos(sel.map((l) => l.id))}
                {!validacionOk && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input type="checkbox" name="forzar" className="size-4 cursor-pointer accent-primary" checked={forzar} onChange={(e) => setForzar(e.currentTarget.checked)} />
                    Confirmar aunque los saldos no cierren
                  </label>
                )}
                <SubmitButton disabled={sel.length === 0 || (!validacionOk && !forzar)} pendingText="Confirmando…">
                  Confirmar {sel.length} línea(s)
                </SubmitButton>
              </ActionForm>
            ) : (
              <div className="ml-auto flex flex-wrap gap-1.5">
                {pendientesSel.length > 0 && modo === null && (
                  <>
                    <ActionForm action={accionLote}>
                      <input type="hidden" name="extractoId" value={extractoId} />
                      {ocultos(pendientesSel.map((l) => l.id))}
                      <SubmitButton name="op" value="confirmar" pendingText="Conciliando…" className="bg-emerald-600 text-white hover:bg-emerald-700">
                        Confirmar {pendientesSel.length}
                      </SubmitButton>
                    </ActionForm>
                    <Button variant="outline" onClick={() => setModo("crear")}>Crear movimientos</Button>
                    <Button variant="ghost" onClick={() => setModo("ignorar")}>Ignorar</Button>
                  </>
                )}
                {ignoradasSel.length > 0 && modo === null && (
                  <ActionForm action={accionLote}>
                    <input type="hidden" name="extractoId" value={extractoId} />
                    {ocultos(ignoradasSel.map((l) => l.id))}
                    <SubmitButton name="op" value="reactivar" variant="outline" pendingText="…">
                      Reactivar {ignoradasSel.length}
                    </SubmitButton>
                  </ActionForm>
                )}
                {ignoradasSel.length > 0 && modo === null && (
                  <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setModo("eliminar")}>
                    Eliminar {ignoradasSel.length}
                  </Button>
                )}
              </div>
            )}
          </div>

          {!revision && modo === "crear" && (
            <ActionForm action={accionLote} className="flex flex-wrap items-end gap-2 border-t pt-2">
              <input type="hidden" name="extractoId" value={extractoId} />
              {ocultos(pendientesSel.map((l) => l.id))}
              <p className="w-full text-xs text-muted-foreground">
                Se crea un movimiento por cada línea ({pendientesSel.length}), con la fecha, importe y texto del banco, y queda conciliado y pendiente de control.
                Para ingresos con cliente u órdenes de pago, crealos de a uno.
              </p>
              <Selector
                name="cuentaContableId" required defaultValue="" className="min-w-56 flex-1" aria-label="Cuenta contable"
                vacio="Cuenta contable…"
                opciones={contables}
              />
              <Selector
                name="medioPago" defaultValue="GASTO_BANCARIO" aria-label="Medio de pago"
                opciones={(["GASTO_BANCARIO", "DEBITO_AUTOMATICO"] as const).map((m) => ({ id: m, label: MEDIO_LABEL[m] }))}
              />
              <SubmitButton name="op" value="crear" pendingText="Creando…">Crear {pendientesSel.length}</SubmitButton>
              <Button type="button" variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
            </ActionForm>
          )}
          {!revision && modo === "eliminar" && (
            <ActionForm action={accionLote} className="flex flex-wrap items-center gap-2 border-t pt-2">
              <input type="hidden" name="extractoId" value={extractoId} />
              {ocultos(ignoradasSel.map((l) => l.id))}
              <p className="flex-1 text-sm">
                ¿Eliminar {ignoradasSel.length} línea(s) ignorada(s)? Dejan de mostrarse; queda registrado en la auditoría.
              </p>
              <SubmitButton name="op" value="eliminar" variant="destructive" pendingText="Eliminando…">
                Eliminar {ignoradasSel.length}
              </SubmitButton>
              <Button type="button" variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
            </ActionForm>
          )}
          {!revision && modo === "ignorar" && (
            <ActionForm action={accionLote} className="flex flex-wrap items-end gap-2 border-t pt-2">
              <input type="hidden" name="extractoId" value={extractoId} />
              {ocultos(pendientesSel.map((l) => l.id))}
              <input
                name="nota"
                maxLength={300}
                autoFocus
                defaultValue={pendientesSel.every((l) => l.estadoImport?.tipo === "duplicada") ? "Duplicada de otro extracto" : ""}
                placeholder="Motivo (opcional)"
                className={cn(inputCls, "min-w-56 flex-1")}
              />
              <SubmitButton name="op" value="ignorar" pendingText="…">Ignorar {pendientesSel.length}</SubmitButton>
              <Button type="button" variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
            </ActionForm>
          )}
        </div>
      )}

      <TablaExportable
        columnas={[
          { label: "Línea" }, { label: "Fecha" }, { label: "Concepto" }, { label: "Detalle" }, { label: "Comprobante" }, { label: "Situación" },
          { label: "Importe", derecha: true }, { label: "Saldo", derecha: true },
        ]}
        filas={lineas.map((l) => [
          String(l.orden), l.fecha, l.concepto, l.detalle ?? "", l.referencia ?? "",
          l.movimiento
            ? `Conciliada con #${l.movimiento.id}${l.movimiento.recibo ? ` · Recibo ${l.movimiento.recibo}` : ""}`
            : l.ignorada ? `Ignorada${l.nota ? `: ${l.nota}` : ""}` : "Pendiente",
          l.importeTexto, l.saldoTexto,
        ])}
      />
      <ul data-no-exportar className="rounded-lg border">
        {visibles.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">No hay líneas en esta vista.</li>}
        {visibles.map((l) => (
          <LineaFila
            key={l.id}
            l={l}
            extractoId={extractoId}
            revision={revision}
            contables={contables}
            clientes={clientes}
            seleccion={l.movimiento ? undefined : { checked: seleccion.has(l.id), onChange: (on) => set([l.id], on) }}
          />
        ))}
      </ul>
    </div>
  );
}
