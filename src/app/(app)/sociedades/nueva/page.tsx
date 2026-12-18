import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { SociedadForm } from "../sociedad-form";

export default async function NuevaSociedadPage() {
  await requirePermiso("estructura.gestionar");
  return (
    <>
      <PageHeader titulo="Nueva sociedad" />
      <SociedadForm />
    </>
  );
}
