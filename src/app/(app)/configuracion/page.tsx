import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { PanelCorreo } from "./panel-correo";

export default async function ConfiguracionPage() {
  await requirePermiso("configuracion.gestionar");
  return (
    <>
      <PageHeader titulo="Configuración" descripcion="Parámetros generales del sistema." />
      <PanelCorreo />
    </>
  );
}
