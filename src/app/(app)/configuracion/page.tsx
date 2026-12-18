import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { BACKUPS_HABILITADOS } from "@/lib/configuracion";
import { CarpetaBackups } from "./carpeta-backups";
import { PanelBackups } from "./panel-backups";

export default async function ConfiguracionPage() {
  await requirePermiso("configuracion.gestionar");
  return (
    <>
      <PageHeader titulo="Configuración" descripcion="Parámetros generales del sistema." />
      {BACKUPS_HABILITADOS ? (
        <PanelBackups />
      ) : (
        <dl>
          <CarpetaBackups />
        </dl>
      )}
    </>
  );
}
