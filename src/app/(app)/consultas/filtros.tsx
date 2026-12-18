import Link from "next/link";
import { FiltrosAuto } from "@/components/filtros-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const selectCls =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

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
      <Input id={name} name={name} type="date" defaultValue={value} required />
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
      <select id={name} name={name} defaultValue={value} className={selectCls}>
        <option value="">{todos}</option>
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
export const esISO = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
