import { carpetaServidor } from "@/lib/configuracion";
import { cn } from "@/lib/utils";
import { CopiarRuta } from "./copiar-ruta";

/** Ruta de la carpeta de backups en el servidor (va dentro de un <dl>). */
export function CarpetaBackups({ className }: { className?: string }) {
  const carpeta = carpetaServidor();
  return (
    <div className={cn("rounded-lg border p-3", className)}>
      <dt className="text-sm font-medium">Ruta configurada para backups</dt>
      <dd className="mt-2">{carpeta ? <CopiarRuta ruta={carpeta.ruta} /> : <span className="text-sm text-muted-foreground">No configurada</span>}</dd>
      {carpeta?.relativa && (
        <dd className="mt-2 text-xs text-muted-foreground">Relativa a la carpeta donde está instalado el sistema.</dd>
      )}
    </div>
  );
}
