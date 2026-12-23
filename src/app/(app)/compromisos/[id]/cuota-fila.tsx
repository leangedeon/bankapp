"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { confirmable } from "@/components/aviso-critico";
import { ClienteCombo, type ClienteOpcion } from "@/components/cliente-field";
import { FechaInput } from "@/components/fecha-input";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { initialFormState } from "@/lib/forms";
import { MEDIOS_SIN_COMPROBANTE, type MedioPago } from "@/lib/movimientos/labels";
import { cn } from "@/lib/utils";
import { operarCuota } from "../actions";

export type CuotaVista = {
  id: number;
  numero: number;
  fecha: string; // ISO
  fechaTexto: string;
  fechaOriginalTexto: string | null; // solo si cambió
  importe: string; // editable "1234,56"
  importeTexto: string;
  importeOriginalTexto: string | null; // solo si cambió
  estado: "PROYECTADA" | "PAGADA" | "ANULADA";
  movimiento: { id: number; estado: "PENDIENTE" | "APROBADO" | "RECHAZADO" } | null;
  vencida: boolean;
};

const inputCls =
  "h-7 rounded-md border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CuotaFila({
  cuota,
  compromisoId,
  activo,
  tipoMovimiento,
  medioPago,
  clientes,
}: {
  cuota: CuotaVista;
  compromisoId: number;
  activo: boolean;
  tipoMovimiento: "INGRESO" | "EGRESO";
  medioPago: MedioPago;
  clientes: ClienteOpcion[];
}) {
  const [modo, setModo] = useState<"ver" | "editar" | "pagar">("ver");
  // Si la operación sale bien se cierra el formulario; si falla, queda abierto con el error.
  const [state, action] = useActionState(async (prev: typeof initialFormState, fd: FormData) => {
    const r = await confirmable(operarCuota)(prev, fd);
    if (r.ok) setModo("ver");
    return r;
  }, initialFormState);
  const pideComprobante = !MEDIOS_SIN_COMPROBANTE.includes(medioPago);

  const estadoTexto =
    cuota.estado === "PAGADA"
      ? cuota.movimiento?.estado === "RECHAZADO"
        ? "Pago rechazado"
        : cuota.movimiento?.estado === "PENDIENTE"
          ? "Pagada (en control)"
          : "Pagada"
      : cuota.estado === "ANULADA"
        ? "Anulada"
        : cuota.vencida
          ? "Vencida sin registrar"
          : "Proyectada";
  const estadoCls =
    estadoTexto === "Pagada"
      ? "text-emerald-700 dark:text-emerald-400"
      : estadoTexto === "Pago rechazado" || estadoTexto === "Vencida sin registrar"
        ? "text-red-700 dark:text-red-400"
        : estadoTexto === "Anulada"
          ? "text-muted-foreground line-through"
          : "text-muted-foreground";

  return (
    <TableRow className={cn(cuota.estado === "ANULADA" && "opacity-50", modo !== "ver" && "bg-muted/40")}>
      <TableCell className="text-muted-foreground tabular-nums">{cuota.numero}</TableCell>
      <TableCell className="whitespace-nowrap">
        {cuota.fechaTexto}
        {cuota.fechaOriginalTexto && <div className="text-xs text-muted-foreground">orig. {cuota.fechaOriginalTexto}</div>}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {cuota.importeTexto}
        {cuota.importeOriginalTexto && <div className="text-xs text-muted-foreground">orig. {cuota.importeOriginalTexto}</div>}
      </TableCell>
      <TableCell className={cn("whitespace-nowrap text-sm", estadoCls)}>
        {estadoTexto}
        {cuota.movimiento && (
          <Link href={`/movimientos/${cuota.movimiento.id}`} className="ml-1 text-xs text-muted-foreground underline underline-offset-4">
            #{cuota.movimiento.id}
          </Link>
        )}
      </TableCell>
      <TableCell className="text-right">
        <div className="ml-auto grid max-w-md justify-items-end gap-1.5">
          {state.error && <FormMessage state={state} />}
          {state.ok && modo === "ver" && <FormMessage state={state} />}

          {cuota.estado === "PROYECTADA" && activo && modo === "ver" && (
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setModo("editar")}>Ajustar</Button>
              <Button size="sm" onClick={() => setModo("pagar")}>
                {tipoMovimiento === "EGRESO" ? "Registrar pago" : "Registrar cobro"}
              </Button>
            </div>
          )}

          {cuota.estado === "PROYECTADA" && modo !== "ver" && (
            <ActionForm action={action} className="flex flex-wrap items-center justify-end gap-1.5">
              <input type="hidden" name="cuotaId" value={cuota.id} />
              <input type="hidden" name="compromisoId" value={compromisoId} />
              <FechaInput name="fecha" defaultValue={cuota.fecha} required aria-label="Fecha" size="sm" className="w-28" />
              <input name="importe" defaultValue={cuota.importe} required aria-label="Importe" inputMode="decimal" className={cn(inputCls, "w-28 text-right")} />
              {modo === "pagar" && pideComprobante && tipoMovimiento === "EGRESO" && (
                <input name="numeroOrdenPago" required placeholder="N° orden de pago" className={cn(inputCls, "w-36")} />
              )}
              {modo === "pagar" && pideComprobante && tipoMovimiento === "INGRESO" && (
                <>
                  <ClienteCombo clientes={clientes} size="sm" placeholder="Cliente…" className="w-48 text-left" />
                  <input name="numeroRecibo" placeholder="N° recibo (opcional)" className={cn(inputCls, "w-36")} />
                </>
              )}
              <SubmitButton name="op" value={modo === "pagar" ? "pagar" : "guardar"} pendingText="…" className="h-7 px-2 text-xs">
                {modo === "pagar" ? "Confirmar" : "Guardar"}
              </SubmitButton>
              <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>Cancelar</Button>
            </ActionForm>
          )}

          {cuota.estado === "PAGADA" && cuota.movimiento?.estado === "RECHAZADO" && (
            <ActionForm action={action}>
              <input type="hidden" name="cuotaId" value={cuota.id} />
              <input type="hidden" name="compromisoId" value={compromisoId} />
              <SubmitButton name="op" value="revertir" variant="outline" pendingText="…" className="h-7 px-2 text-xs">
                Volver a proyectada
              </SubmitButton>
            </ActionForm>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
