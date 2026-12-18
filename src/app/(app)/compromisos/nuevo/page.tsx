import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { opcionesFormulario } from "../../movimientos/opciones";
import { CompromisoForm } from "../compromiso-form";

export default async function NuevoCompromisoPage() {
  const user = await requirePermiso("movimientos.gestionar");
  const { cuentas, contables } = await opcionesFormulario(user);
  return (
    <>
      <PageHeader
        titulo="Nuevo compromiso"
        descripcion={
          <>
            <Link href="/compromisos" className="underline-offset-4 hover:underline">Préstamos y leasing</Link>
            {" · "}Préstamo, leasing u otro movimiento previsto en cuotas mensuales.
          </>
        }
      />
      {cuentas.length === 0 || contables.length === 0 ? (
        <p className="max-w-xl rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          Primero tiene que haber cuentas bancarias asignadas y cuentas contables.
        </p>
      ) : (
        <CompromisoForm cuentas={cuentas} contables={contables} />
      )}
    </>
  );
}
