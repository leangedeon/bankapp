import Link from "next/link";
import { FechaInput } from "@/components/fecha-input";
import { FiltrosAuto } from "@/components/filtros-form";
import { Selector } from "@/components/selector";
import { Label } from "@/components/ui/label";

/** Estilo del campo del filtro múltiple (<MultiFiltro>). */
export const selectCls =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

/** Formulario GET de filtros para las consultas (se aplica solo al cambiar). */
export function FiltrosForm({ children, limpiar }: { children: React.ReactNode; limpiar: string }) {
  return (
    <FiltrosAuto className="mb-6 flex flex-wrap items-end gap-3">
      {children}
      <Link href={limpiar} className="pb-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline">Limpiar</Link>
    </FiltrosAuto>
  );
}

export function FechaFiltro({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <FechaInput id={name} name={name} defaultValue={value} required />
    </div>
  );
}

export function SelectFiltro({
  name,
  label,
  value,
  todos,
  opciones,
  className,
}: {
  name: string;
  label: string;
  value: string;
  todos: string;
  opciones: { id: number | string; label: string }[];
  className?: string;
}) {
  return (
    <div className={`grid max-w-full min-w-0 gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={name}>{label}</Label>
      <Selector id={name} name={name} defaultValue={value} vacio={todos} opciones={opciones} />
    </div>
  );
}

export const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
export const esISO = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
