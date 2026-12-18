import Link from "next/link";
import { CalendarClock, FileUp, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { puede } from "@/lib/auth/permissions";
import { fmtFecha } from "@/lib/format";
import { agendaInicio, avisosInicio, tieneCuentas } from "@/lib/inicio";
import { nombreDia } from "@/lib/movimientos/labels";
import { hoyDate } from "@/lib/saldos";
import { ParaResolver, ProximosDias } from "./inicio";

export default async function InicioPage() {
  const user = await requireUser();
  const gestiona = puede(user, "movimientos.gestionar");
  const hoy = hoyDate();
  const conCuentas = await tieneCuentas(user);
  const [avisos, agenda] = conCuentas
    ? await Promise.all([avisosInicio(user), gestiona ? agendaInicio(user) : null])
    : [[], null];

  return (
    <>
      <PageHeader titulo={`Hola, ${user.nombre}`} descripcion={`${nombreDia(hoy)} ${fmtFecha(hoy)}`}>
        {gestiona && conCuentas && (
          <>
            <Link href="/movimientos/nuevo" className={buttonVariants()}>
              <Plus /> Nuevo movimiento
            </Link>
            <Link href="/conciliacion" className={buttonVariants({ variant: "outline" })}>
              <FileUp /> Importar extracto
            </Link>
            <Link href="/compromisos/nuevo" className={buttonVariants({ variant: "outline" })}>
              <CalendarClock /> Nuevo préstamo o leasing
            </Link>
          </>
        )}
      </PageHeader>

      {conCuentas ? (
        <div className="grid max-w-6xl items-start gap-8 *:min-w-0 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <ParaResolver avisos={avisos} />
          {agenda && <ProximosDias agenda={agenda} />}
        </div>
      ) : (
        <p className="max-w-3xl rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          {puede(user, "estructura.gestionar") ? (
            <>
              Todavía no hay cuentas cargadas. Empezá por{" "}
              <Link href="/sociedades" className="text-foreground underline underline-offset-4">Sociedades y cuentas</Link>.
            </>
          ) : (
            "No tenés cuentas asignadas. Pedile acceso a un administrador."
          )}
        </p>
      )}
    </>
  );
}
