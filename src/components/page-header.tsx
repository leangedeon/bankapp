import { Exportar } from "@/components/exportar";

export function PageHeader({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div data-cabecera className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descripcion && <p data-descripcion className="mt-1 text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Exportar />
        {children}
      </div>
    </div>
  );
}
