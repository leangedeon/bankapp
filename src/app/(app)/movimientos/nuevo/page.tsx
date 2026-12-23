import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { MovimientoForm } from "../movimiento-form";
import { opcionesFormulario } from "../opciones";

export default async function NuevoMovimientoPage() {
  const user = await requirePermiso("movimientos.gestionar");
  const { cuentas, contables, clientes } = await opcionesFormulario(user);

  const faltan = [cuentas.length === 0 && "cuentas bancarias asignadas", contables.length === 0 && "cuentas contables"].filter(Boolean);

  return (
    <>
      <PageHeader
        titulo="Nuevo movimiento"
        descripcion={
          <>
            <Link href="/movimientos" className="underline-offset-4 hover:underline">Movimientos</Link>
            {" · "}Queda pendiente de control hasta que un validador lo apruebe.
          </>
        }
      />
      {faltan.length > 0 ? (
        <p className="max-w-xl rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          Para cargar movimientos primero tiene que haber {faltan.join(" y ")}.
        </p>
      ) : (
        <MovimientoForm cuentas={cuentas} contables={contables} clientes={clientes} />
      )}
    </>
  );
}
