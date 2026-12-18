import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { requirePermiso } from "@/lib/auth/guards";
import { puede } from "@/lib/auth/permissions";
import { arbolEstructura, cuentasMonedaPermitidas } from "@/lib/access";

export default async function SociedadesPage() {
  const user = await requirePermiso("estructura.ver");
  const esAdmin = puede(user, "estructura.gestionar");
  const sociedades = await arbolEstructura(await cuentasMonedaPermitidas(user));

  return (
    <>
      <PageHeader
        titulo="Sociedades y cuentas"
        descripcion={esAdmin ? "Alta y edición de sociedades, cuentas bancarias y monedas." : "Sociedades y cuentas a las que tenés acceso."}
      >
        {esAdmin && (
          <Link href="/sociedades/nueva" className={buttonVariants()}>
            <Plus /> Nueva sociedad
          </Link>
        )}
      </PageHeader>

      {sociedades.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay sociedades cargadas.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {sociedades.map((s) => (
            <Link key={s.id} href={`/sociedades/${s.id}`} className="rounded-xl border p-4 transition-colors hover:bg-muted/40">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-medium">{s.nombre}</h2>
                  {s.cuit && <p className="text-xs text-muted-foreground">CUIT {s.cuit}</p>}
                </div>
                {!s.activa && <Badge variant="secondary">Inactiva</Badge>}
              </div>
              <ul className="mt-3 grid gap-1 text-sm">
                {s.cuentasBancarias.length === 0 && <li className="text-muted-foreground">Sin cuentas bancarias</li>}
                {s.cuentasBancarias.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <span className={c.activa ? "" : "text-muted-foreground line-through"}>
                      {c.banco} · {c.numero}
                    </span>
                    <span className="flex gap-1">
                      {c.monedas.map((m) => (
                        <span key={m.id} className={`rounded px-1.5 py-0.5 font-mono text-xs ${m.activa ? "bg-muted" : "text-muted-foreground line-through"}`}>
                          {m.moneda}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
