"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { TablaExportable } from "@/components/exportar";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { aprobar } from "../movimientos/actions";
import { ControlActions } from "../movimientos/control-actions";

export type FilaPendiente = {
  id: number;
  fecha: string;
  dia: string;
  cuenta: string;
  tipo: "INGRESO" | "EGRESO";
  importe: string;
  detalle: string;
  medio: string;
  contable: string;
  comprobante: string;
  observaciones: string | null;
  cargadoPor: string;
};

export function PendientesTabla({ filas }: { filas: FilaPendiente[] }) {
  const [seleccion, setSel] = useState<Set<number>>(new Set());
  const [state, action] = useActionState(confirmable(aprobar), initialFormState);
  const seleccionables = filas.map((f) => f.id);
  // Solo cuentan los seleccionados que siguen pendientes (los aprobados desaparecen de `filas`).
  const sel = new Set(seleccionables.filter((id) => seleccion.has(id)));

  if (filas.length === 0) {
    return (
      <div className="grid gap-3">
        <FormMessage state={state} />
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No hay movimientos pendientes de control. 🎉
        </p>
      </div>
    );
  }

  const todos =
    seleccionables.length > 0 && seleccionables.every((id) => sel.has(id));

  return (
    <div className="grid gap-4">
      <FormMessage state={state} />
      <ActionForm
        action={action}
        className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 px-4 py-2.5 print:hidden"
      >
        {[...sel].map((id) => (
          <input key={id} type="hidden" name="id" value={id} />
        ))}
        <label
          className={cn(
            "flex items-center gap-2 text-sm",
            seleccionables.length === 0
              ? "cursor-not-allowed opacity-50"
              : "cursor-pointer",
          )}
        >
          <input
            type="checkbox"
            className="size-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
            checked={todos}
            disabled={seleccionables.length === 0}
            onChange={(e) =>
              setSel(
                e.currentTarget.checked ? new Set(seleccionables) : new Set(),
              )
            }
          />
          Seleccionar todos
        </label>
        <span className="text-sm text-muted-foreground">
          {filas.length} pendiente(s) · {sel.size} seleccionado(s)
        </span>
        {sel.size > 0 && (
          <SubmitButton
            pendingText="Aprobando…"
            className="ml-auto bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Aprobar {sel.size} seleccionado(s)
          </SubmitButton>
        )}
      </ActionForm>

      <TablaExportable
        columnas={[
          { label: "#" }, { label: "Fecha" }, { label: "Cuenta" }, { label: "Detalle" }, { label: "Medio" }, { label: "Cta. contable" },
          { label: "Comprobante" }, { label: "Cargado por" }, { label: "Observaciones" }, { label: "Importe", derecha: true },
        ]}
        filas={filas.map((f) => [String(f.id), f.fecha, f.cuenta, f.detalle, f.medio, f.contable, f.comprobante, f.cargadoPor, f.observaciones ?? "", f.importe])}
      />
      <ul data-no-exportar className="grid gap-3">
        {filas.map((f) => (
          <li
            key={f.id}
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-4 rounded-xl border p-4 lg:grid-cols-[auto_minmax(0,1fr)_280px] lg:gap-x-4",
              sel.has(f.id) && "border-primary/50 bg-primary/5",
            )}
          >
            <input
              type="checkbox"
              aria-label={`Seleccionar movimiento ${f.id}`}
              className="mt-1 size-4 cursor-pointer accent-primary"
              checked={sel.has(f.id)}
              onChange={(e) => {
                const on = e.currentTarget.checked;
                setSel((prev) => {
                  const next = new Set(prev);
                  if (on) next.add(f.id);
                  else next.delete(f.id);
                  return next;
                });
              }}
            />
            <div className="grid min-w-0 gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <Link
                  href={`/movimientos/${f.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  #{f.id} · {f.detalle}
                </Link>
                <span
                  className={cn(
                    "text-lg font-medium tabular-nums",
                    f.tipo === "INGRESO"
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-red-700 dark:text-red-400",
                  )}
                >
                  {f.importe}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {f.dia} {f.fecha} · {f.cuenta}
              </p>
              <dl className="mt-1 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                <div>
                  <dt className="inline text-muted-foreground">Medio: </dt>
                  <dd className="inline">{f.medio}</dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">
                    Cta. contable:{" "}
                  </dt>
                  <dd className="inline">{f.contable}</dd>
                </div>
                {f.comprobante && (
                  <div>
                    <dt className="inline text-muted-foreground">
                      Comprobante:{" "}
                    </dt>
                    <dd className="inline">{f.comprobante}</dd>
                  </div>
                )}
                <div>
                  <dt className="inline text-muted-foreground">
                    Cargado por:{" "}
                  </dt>
                  <dd className="inline">{f.cargadoPor}</dd>
                </div>
                {f.observaciones && (
                  <div className="sm:col-span-2">
                    <dt className="inline text-muted-foreground">Obs.: </dt>
                    <dd className="inline whitespace-pre-wrap">
                      {f.observaciones}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <div className="col-span-2 print:hidden lg:col-span-1 lg:border-l lg:pl-4">
              <ControlActions id={f.id} compacto />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
