"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { ClienteCombo, type ClienteOpcion } from "@/components/cliente-field";
import { FechaInput } from "@/components/fecha-input";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Selector } from "@/components/selector";
import { Tooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { initialFormState, type FormState } from "@/lib/forms";
import { MEDIO_LABEL, MEDIOS_SIN_COMPROBANTE, type MedioPago } from "@/lib/movimientos/labels";
import { cn } from "@/lib/utils";
import { guardarLinea, operarLinea } from "../actions";

export type CandidatoVista = { id: number; faltaRecibo: boolean; detalle: string; fecha: string; estado: string; motivo: string };

/** Cuota de préstamo/leasing sin pagar que puede corresponder a la línea. */
export type CuotaVista = {
  id: number;
  compromisoId: number;
  texto: string;
  fecha: string;
  importe: string;
  exacto: boolean;
  comprobante: "orden" | "recibo" | null; // dato que pide el medio de pago del compromiso
};

/** Estado de la línea al importar: bien leída y lista, duplicada de otro extracto, o a revisar. */
export type EstadoImport = { tipo: "ok" | "duplicada" | "revisar"; motivo: string };

export const ESTADO_IMPORT = {
  ok: { label: "OK", cls: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
  duplicada: { label: "Duplicada", cls: "bg-violet-500/15 text-violet-800 dark:text-violet-300" },
  revisar: { label: "A revisar", cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
} as const;

export type LineaVista = {
  id: number;
  orden: number;
  fechaISO: string;
  fecha: string;
  dia: string;
  referencia: string | null;
  concepto: string;
  detalle: string | null;
  importe: string; // editable (formato es-AR, con signo)
  importeTexto: string;
  positivo: boolean;
  saldo: string; // editable
  saldoTexto: string;
  saldoError: boolean;
  editada: boolean;
  ignorada: boolean;
  nota: string | null;
  movimiento: { id: number; faltaRecibo: boolean; recibo: string | null; detalle: string; estado: string; cuota: { id: number; compromisoId: number; vinculada: boolean; texto: string } | null } | null;
  candidatos: CandidatoVista[];
  cuotas: CuotaVista[];
  medioSugerido: MedioPago;
  estadoImport: EstadoImport | null;
};

const inputCls =
  "h-7 rounded-md border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Modo = "ver" | "recibo" | "corregir" | "vincular" | "crear" | "ignorar" | "eliminar" | `cuota-${number}`;

export function LineaFila({
  l,
  extractoId,
  revision,
  contables,
  clientes,
  seleccion,
}: {
  l: LineaVista;
  extractoId: number;
  revision: boolean;
  contables: { id: number; label: string }[];
  clientes: ClienteOpcion[];
  seleccion?: { checked: boolean; onChange: (on: boolean) => void };
}) {
  const [modo, setModo] = useState<Modo>("ver");
  const [medio, setMedio] = useState<MedioPago>(l.medioSugerido);
  const cerrarSiOk = (fn: (p: FormState, fd: FormData) => Promise<FormState>) => async (p: FormState, fd: FormData) => {
    const r = await fn(p, fd);
    if (r.ok) setModo("ver");
    return r;
  };
  const [stLinea, accionLinea] = useActionState(cerrarSiOk(confirmable(operarLinea)), initialFormState);
  const [stEdit, accionEdit] = useActionState(cerrarSiOk(guardarLinea), initialFormState);
  const state = stEdit.error || stEdit.message ? stEdit : stLinea;

  const ocultos = (
    <>
      <input type="hidden" name="extractoId" value={extractoId} />
      <input type="hidden" name="lineaId" value={l.id} />
    </>
  );

  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-3 border-b px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_320px]",
        l.saldoError && "bg-red-500/5",
        l.movimiento && "bg-emerald-500/[0.03]",
        l.ignorada && "opacity-60",
        seleccion?.checked && "bg-primary/5",
      )}
    >
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {seleccion && (
              <input
                type="checkbox"
                aria-label={`Seleccionar línea ${l.orden}`}
                className="size-4 cursor-pointer accent-primary"
                checked={seleccion.checked}
                onChange={(e) => seleccion.onChange(e.currentTarget.checked)}
              />
            )}
            <span className="text-xs text-muted-foreground tabular-nums">{l.orden}</span>
            <span className="font-medium">{l.concepto}</span>
            {l.estadoImport && (
              <Tooltip texto={l.estadoImport.motivo} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", ESTADO_IMPORT[l.estadoImport.tipo].cls)}>
                {ESTADO_IMPORT[l.estadoImport.tipo].label}
              </Tooltip>
            )}
            {l.editada && <span className="text-xs text-amber-700 dark:text-amber-400">(corregida)</span>}
          </p>
          <span className={cn("font-medium tabular-nums", l.positivo ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400")}>
            {l.importeTexto}
          </span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-xs text-muted-foreground">
          <span className="min-w-0 truncate">
            {l.dia} {l.fecha}
            {l.referencia && ` · Comp. ${l.referencia}`}
            {l.detalle && ` · ${l.detalle}`}
          </span>
          <span className={cn("tabular-nums", l.saldoError && "font-medium text-red-700 dark:text-red-400")}>
            Saldo {l.saldoTexto}
            {l.saldoError && " ✗ no cierra"}
          </span>
        </div>
        {l.movimiento && (
          <p className="text-xs">
            <span className="text-emerald-700 dark:text-emerald-400">✓ Conciliada con </span>
            <Link href={`/movimientos/${l.movimiento.id}`} className="underline underline-offset-4">
              #{l.movimiento.id} {l.movimiento.detalle}
            </Link>
            {l.movimiento.recibo && ` · Recibo ${l.movimiento.recibo}`}
            {l.movimiento.estado === "PENDIENTE" && <span className="text-amber-700 dark:text-amber-400"> (pendiente de control)</span>}
            {l.movimiento.cuota && (
              <>
                {" · Pago de la "}
                <Link href={`/compromisos/${l.movimiento.cuota.compromisoId}`} className="underline underline-offset-4">
                  {l.movimiento.cuota.texto.replace(/^Cuota/, "cuota")}
                </Link>
              </>
            )}
          </p>
        )}
        {l.ignorada && <p className="text-xs">Ignorada{l.nota ? `: ${l.nota}` : ""}</p>}
        {l.estadoImport && l.estadoImport.tipo !== "ok" && (
          <p className={cn("text-xs", l.estadoImport.tipo === "duplicada" ? "text-violet-700 dark:text-violet-300" : "text-amber-700 dark:text-amber-400")}>
            {l.estadoImport.motivo}
          </p>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] content-start justify-items-end gap-1.5 print:hidden">
        {(state.error || (state.ok && modo === "ver")) && <FormMessage state={state} />}

        {/* Revisión: corregir la lectura */}
        {revision && modo === "ver" && (
          <Button size="sm" variant="ghost" onClick={() => setModo("corregir")}>Corregir</Button>
        )}
        {revision && modo === "corregir" && (
          <ActionForm action={accionEdit} className="grid w-full gap-1.5">
            {ocultos}
            <div className="grid grid-cols-2 gap-1.5">
              <FechaInput name="fecha" defaultValue={l.fechaISO} size="sm" aria-label="Fecha" />
              <input name="concepto" defaultValue={l.concepto} className={inputCls} aria-label="Concepto" />
              <input name="importe" defaultValue={l.importe} className={cn(inputCls, "text-right")} aria-label="Importe con signo" />
              <input name="saldo" defaultValue={l.saldo} className={cn(inputCls, "text-right")} aria-label="Saldo" />
            </div>
            <input name="detalle" defaultValue={l.detalle ?? ""} className={inputCls} aria-label="Detalle" />
            <div className="flex justify-end gap-1.5">
              <SubmitButton pendingText="…" className="h-7 px-2 text-xs">Guardar</SubmitButton>
              <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
            </div>
          </ActionForm>
        )}

        {/* Conciliada / ignorada */}
        {!revision && l.movimiento && modo === "recibo" && (
          <ActionForm action={accionLinea} className="flex items-center justify-end gap-1.5">
            {ocultos}
            <input name="numeroRecibo" required autoFocus maxLength={30} placeholder="N° de recibo" aria-label="N° de recibo" className={cn(inputCls, "w-32")} />
            <SubmitButton name="op" value="recibo" pendingText="…" className="h-7 px-2 text-xs">Guardar</SubmitButton>
            <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
          </ActionForm>
        )}
        {!revision && l.movimiento && modo !== "recibo" && (
          <ActionForm action={accionLinea} className="flex gap-1">
            {ocultos}
            {l.movimiento.faltaRecibo && (
              <Button type="button" variant="outline" className="h-7 px-2 text-xs" onClick={() => setModo("recibo")}>Cargar recibo</Button>
            )}
            {l.movimiento.cuota?.vinculada && <input type="hidden" name="cuotaId" value={l.movimiento.cuota.id} />}
            {l.movimiento.cuota?.vinculada && (
              <SubmitButton name="op" value="desvincular_cuota" variant="ghost" pendingText="…" className="h-7 px-2 text-xs">
                Desvincular cuota
              </SubmitButton>
            )}
            <SubmitButton name="op" value="deshacer" variant="ghost" pendingText="…" className="h-7 px-2 text-xs">Deshacer</SubmitButton>
          </ActionForm>
        )}
        {!revision && l.movimiento && !l.movimiento.cuota && l.cuotas.length > 0 && (
          <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-1">
            <p className="text-right text-xs text-muted-foreground">¿Es el pago de una cuota?</p>
            {l.cuotas.map((q) => (
              <ActionForm key={q.id} action={accionLinea} className="flex items-center justify-end gap-2 text-xs">
                {ocultos}
                <input type="hidden" name="cuotaId" value={q.id} />
                <CuotaTexto q={q} />
                <SubmitButton name="op" value="vincular_cuota" variant="outline" pendingText="…" className="h-7 px-2 text-xs">Vincular</SubmitButton>
              </ActionForm>
            ))}
          </div>
        )}
        {!revision && l.ignorada && modo !== "eliminar" && (
          <ActionForm action={accionLinea} className="flex gap-1">
            {ocultos}
            <SubmitButton name="op" value="reactivar" variant="ghost" pendingText="…" className="h-7 px-2 text-xs">Reactivar</SubmitButton>
            <Button type="button" variant="ghost" className="h-7 px-2 text-xs text-destructive hover:text-destructive" onClick={() => setModo("eliminar")}>
              Eliminar
            </Button>
          </ActionForm>
        )}
        {!revision && l.ignorada && modo === "eliminar" && (
          <ActionForm action={accionLinea} className="flex flex-wrap items-center justify-end gap-1.5">
            {ocultos}
            <span className="text-xs">¿Eliminar la línea?</span>
            <SubmitButton name="op" value="eliminar" variant="destructive" pendingText="…" className="h-7 px-2 text-xs">Eliminar</SubmitButton>
            <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
          </ActionForm>
        )}

        {/* Pendiente: candidatos y acciones */}
        {!revision && !l.movimiento && !l.ignorada && (
          <>
            {modo === "ver" && l.candidatos.length > 0 && (
              <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-1">
                {l.candidatos.slice(0, 3).map((c) => (
                  <ActionForm key={c.id} action={accionLinea} className="flex flex-wrap items-center justify-end gap-2 text-xs">
                    {ocultos}
                    <input type="hidden" name="movimientoId" value={c.id} />
                    <Tooltip texto={c.motivo} enfocable className="min-w-0 flex-1 truncate text-right text-muted-foreground">
                      #{c.id} {c.detalle} · {c.fecha}
                      {c.estado === "PENDIENTE" && " · en control"}
                    </Tooltip>
                    {c.faltaRecibo && (
                      <input name="numeroRecibo" maxLength={30} placeholder="N° recibo" aria-label="N° de recibo (opcional)" className={cn(inputCls, "w-24")} />
                    )}
                    <SubmitButton name="op" value="vincular" pendingText="…" className="h-7 px-2 text-xs">Vincular</SubmitButton>
                  </ActionForm>
                ))}
              </div>
            )}
            {modo === "ver" && l.cuotas.length > 0 && (
              <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-1">
                <p className="text-right text-xs text-muted-foreground">Cuotas sin pagar que coinciden:</p>
                {l.cuotas.map((q) =>
                  q.comprobante ? (
                    <div key={q.id} className="flex items-center justify-end gap-2 text-xs">
                      <CuotaTexto q={q} />
                      <Button size="sm" className="h-7 px-2 text-xs" onClick={() => setModo(`cuota-${q.id}`)}>Pagar cuota</Button>
                    </div>
                  ) : (
                    <ActionForm key={q.id} action={accionLinea} className="flex items-center justify-end gap-2 text-xs">
                      {ocultos}
                      <input type="hidden" name="cuotaId" value={q.id} />
                      <CuotaTexto q={q} />
                      <SubmitButton name="op" value="pagar_cuota" pendingText="…" className="h-7 px-2 text-xs">
                        Pagar cuota
                      </SubmitButton>
                    </ActionForm>
                  ),
                )}
              </div>
            )}
            {l.cuotas
              .filter((q) => modo === `cuota-${q.id}`)
              .map((q) => (
                <ActionForm key={q.id} action={accionLinea} className="grid w-full gap-1.5">
                  {ocultos}
                  <input type="hidden" name="cuotaId" value={q.id} />
                  <p className="text-right text-xs">Pago de la {q.texto.replace(/^Cuota/, "cuota")}</p>
                  {q.comprobante === "recibo" ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClienteCombo clientes={clientes} size="sm" autoFocus placeholder="Cliente…" />
                      <input name="numeroRecibo" placeholder="N° recibo (opcional)" className={inputCls} />
                    </div>
                  ) : (
                    <input name="numeroOrdenPago" required autoFocus placeholder="N° orden de pago" className={inputCls} />
                  )}
                  <div className="flex justify-end gap-1.5">
                    <SubmitButton name="op" value="pagar_cuota" pendingText="…" className="h-7 px-2 text-xs">Pagar y conciliar</SubmitButton>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
                  </div>
                </ActionForm>
              ))}
            {modo === "ver" && (
              <div className="flex flex-wrap justify-end gap-1">
                <Button size="sm" variant="outline" onClick={() => setModo("vincular")}>Vincular con #</Button>
                <Button size="sm" variant="outline" onClick={() => setModo("crear")}>Crear movimiento</Button>
                <Button size="sm" variant="ghost" onClick={() => setModo("ignorar")}>Ignorar</Button>
              </div>
            )}
            {modo === "vincular" && (
              <ActionForm action={accionLinea} className="flex items-center justify-end gap-1.5">
                {ocultos}
                <input name="movimientoId" inputMode="numeric" placeholder="N° de movimiento" required autoFocus className={cn(inputCls, "w-36")} />
                <SubmitButton name="op" value="vincular" pendingText="…" className="h-7 px-2 text-xs">Vincular</SubmitButton>
                <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
              </ActionForm>
            )}
            {modo === "crear" && (
              <ActionForm action={accionLinea} className="grid w-full gap-1.5">
                {ocultos}
                <Selector
                  name="cuentaContableId" required defaultValue="" size="sm" aria-label="Cuenta contable"
                  vacio="Cuenta contable…"
                  opciones={contables}
                />
                <Selector
                  name="medioPago" value={medio} onChange={(e) => setMedio(e.currentTarget.value as MedioPago)} size="sm" aria-label="Medio de pago"
                  opciones={(["TRANSFERENCIA", "DEBITO_AUTOMATICO", "GASTO_BANCARIO", "EFECTIVO"] as const).map((m) => ({ id: m, label: MEDIO_LABEL[m] }))}
                />
                {!MEDIOS_SIN_COMPROBANTE.includes(medio) &&
                  (l.positivo ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClienteCombo clientes={clientes} size="sm" placeholder="Cliente…" />
                      <input name="numeroRecibo" placeholder="N° recibo (opcional)" className={inputCls} />
                    </div>
                  ) : (
                    <input name="numeroOrdenPago" required placeholder="N° orden de pago" className={inputCls} />
                  ))}
                <div className="flex justify-end gap-1.5">
                  <SubmitButton name="op" value="crear" pendingText="…" className="h-7 px-2 text-xs">Crear y conciliar</SubmitButton>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
                </div>
              </ActionForm>
            )}
            {modo === "ignorar" && (
              <ActionForm action={accionLinea} className="flex w-full items-center justify-end gap-1.5">
                {ocultos}
                <input name="nota" autoFocus maxLength={300} placeholder="Motivo (opcional)" className={cn(inputCls, "flex-1")} />
                <SubmitButton name="op" value="ignorar" pendingText="…" className="h-7 px-2 text-xs">Ignorar</SubmitButton>
                <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
              </ActionForm>
            )}
          </>
        )}
      </div>
    </li>
  );
}

function CuotaTexto({ q }: { q: CuotaVista }) {
  return (
    <Tooltip texto={`${q.texto} · vence ${q.fecha} · ${q.importe}`} className="min-w-0 flex-1 truncate text-right text-muted-foreground">
      <Link href={`/compromisos/${q.compromisoId}`} className="underline-offset-4 hover:underline">{q.texto}</Link> · {q.fecha}
      {!q.exacto && <span className="text-amber-700 dark:text-amber-400"> · proyectada {q.importe}</span>}
    </Tooltip>
  );
}
