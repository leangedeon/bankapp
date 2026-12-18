import Link from "next/link";
import { ChevronRight, CircleAlert, CircleCheck, Clock } from "lucide-react";
import { Importe } from "@/components/movimientos";
import { Badge } from "@/components/ui/badge";
import { fmtFecha, fmtImporte } from "@/lib/format";
import type { Agenda, Aviso, ItemAgenda, Total } from "@/lib/inicio";
import { nombreDia } from "@/lib/movimientos/labels";

export function ParaResolver({ avisos }: { avisos: Aviso[] }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-medium">Para resolver</h2>
      {avisos.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border p-4 text-sm">
          <CircleCheck className="size-4 text-emerald-700 dark:text-emerald-400" aria-hidden /> Estás al día: no hay nada pendiente.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {avisos.map((a) => (
            <li key={a.clave}>
              <Link href={a.href} className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/40">
                {a.urgente ? (
                  <CircleAlert className="size-4 shrink-0 text-red-700 dark:text-red-400" aria-label="Vencido" />
                ) : (
                  <Clock className="size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{a.texto}</span>
                  <span className="block text-xs text-muted-foreground">{a.detalle}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "a pagar $ X · a cobrar $ Y · a pagar US$ Z" (omite los ceros). */
function totalesTexto(totales: Total[]) {
  return totales
    .flatMap((t) => [
      !t.pagar.isZero() && `a pagar ${fmtImporte(t.pagar, t.moneda)}`,
      !t.cobrar.isZero() && `a cobrar ${fmtImporte(t.cobrar, t.moneda)}`,
    ])
    .filter(Boolean)
    .join(" · ");
}

export function ProximosDias({ agenda }: { agenda: Agenda }) {
  const { hoy, hasta, items, totales, chequesAtrasados } = agenda;
  const dias = new Map<number, ItemAgenda[]>();
  for (const i of items) dias.set(i.fecha.getTime(), [...(dias.get(i.fecha.getTime()) ?? []), i]);
  const etiqueta = (t: number) => {
    const d = Math.round((t - hoy.getTime()) / 86_400_000);
    return d === 0 ? "Hoy" : d === 1 ? "Mañana" : nombreDia(new Date(t));
  };

  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-medium">Próximos 7 días</h2>
        <p className="text-sm text-muted-foreground">Cheques, cuotas y movimientos previstos hasta el {fmtFecha(hasta)}.</p>
      </div>
      <div className="overflow-hidden rounded-xl border">
        {items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No hay pagos ni cobros previstos.</p>
        ) : (
          [...dias].map(([t, delDia]) => (
            <div key={t} className="border-b last:border-b-0">
              <h3 className="bg-muted/40 px-4 py-1.5 text-xs font-medium">
                {etiqueta(t)} <span className="font-normal text-muted-foreground">{fmtFecha(new Date(t))}</span>
              </h3>
              <ul className="divide-y">
                {delDia.map((i) => (
                  <li key={i.clave}>
                    <Link href={i.href} className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40">
                      <span className="min-w-0">
                        <span className="block break-words">{i.detalle}</span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                          {i.origen} · {i.cuenta}
                          {i.sinControlar && (
                            <Badge variant="secondary" className="bg-amber-500/15 text-amber-800 dark:text-amber-300">Pendiente de control</Badge>
                          )}
                        </span>
                      </span>
                      <Importe tipo={i.tipo} importe={i.importe} moneda={i.moneda} className="font-medium" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
        {totales.length > 0 && (
          <dl className="grid gap-3 border-t bg-muted/40 px-4 py-3 text-sm">
            {totales.map((t) => (
              <div key={t.moneda} className="flex flex-wrap justify-between gap-x-6 gap-y-1">
                <dt className="font-medium">Total en {t.moneda === "ARS" ? "pesos" : "dólares"}</dt>
                <dd className="flex flex-wrap gap-x-6 gap-y-1">
                  {([["A pagar", "EGRESO", t.pagar], ["A cobrar", "INGRESO", t.cobrar]] as const).map(([nombre, tipo, v]) => (
                    <span key={tipo}>
                      <span className="text-muted-foreground">{nombre}</span>{" "}
                      {v.isZero() ? (
                        <span className="tabular-nums">{fmtImporte(v, t.moneda)}</span>
                      ) : (
                        <Importe tipo={tipo} importe={v} moneda={t.moneda} className="font-semibold" />
                      )}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {chequesAtrasados.cantidad > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          No incluye {chequesAtrasados.cantidad === 1 ? "1 cheque en cartera con fecha de pago ya cumplida" : `${chequesAtrasados.cantidad} cheques en cartera con fecha de pago ya cumplida`}
          {" "}({totalesTexto(chequesAtrasados.totales)}), que {chequesAtrasados.cantidad === 1 ? "puede" : "pueden"} impactar en cualquier momento.{" "}
          <Link href={`/cheques?vista=${chequesAtrasados.totales.some((t) => !t.cobrar.isZero()) ? "recibidos" : "emitidos"}`} className="underline underline-offset-4">Ver cheques</Link>
        </p>
      )}
    </section>
  );
}
