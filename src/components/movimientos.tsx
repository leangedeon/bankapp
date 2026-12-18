import { Badge } from "@/components/ui/badge";
import { fmtImporte } from "@/lib/format";
import { ESTADO_LABEL } from "@/lib/movimientos/labels";
import { cn } from "@/lib/utils";

export function EstadoBadge({ estado }: { estado: keyof typeof ESTADO_LABEL }) {
  const cls = {
    PENDIENTE: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    APROBADO: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
    RECHAZADO: "bg-red-500/15 text-red-800 dark:text-red-300",
  }[estado];
  return (
    <Badge variant="secondary" className={cn("whitespace-nowrap", cls)}>
      {estado === "PENDIENTE" ? "Pendiente" : ESTADO_LABEL[estado]}
    </Badge>
  );
}

/** Importe con signo y color según ingreso/egreso. */
export function Importe({
  tipo,
  importe,
  moneda,
  className,
}: {
  tipo: "INGRESO" | "EGRESO";
  importe: { toString(): string };
  moneda: "ARS" | "USD";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "whitespace-nowrap tabular-nums",
        tipo === "INGRESO" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400",
        className,
      )}
    >
      {tipo === "EGRESO" ? "−" : "+"}
      {fmtImporte(importe, moneda)}
    </span>
  );
}
