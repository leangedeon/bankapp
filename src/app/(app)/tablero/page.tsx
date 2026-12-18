import Link from "next/link";
import { FiltrosAuto } from "@/components/filtros-form";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { requirePermiso } from "@/lib/auth/guards";
import { resumenCartera } from "@/lib/cheques";
import { db } from "@/lib/db";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { agruparPorSociedad, comprometidoA, fechaISO, finDeAnio, hoyDate, saldosA } from "@/lib/saldos";
import { cn } from "@/lib/utils";
import { esISO, FechaFiltro, str } from "../consultas/filtros";
import type { Prisma } from "@/generated/prisma/client";

function M({ v, moneda, className }: { v: Prisma.Decimal; moneda: "ARS" | "USD"; className?: string }) {
  return <span className={cn("tabular-nums", v.isNegative() && "text-red-700 dark:text-red-400", className)}>{fmtImporte(v, moneda)}</span>;
}

export default async function TableroPage({ searchParams }: PageProps<"/tablero">) {
  const user = await requirePermiso("tablero.ver");
  const sp = await searchParams;
  const hastaStr = esISO(str(sp.hasta)) ? str(sp.hasta) : fechaISO(finDeAnio());
  const hasta = new Date(`${hastaStr}T00:00:00Z`);
  const hoy = hoyDate();

  const [saldos, cartera, comprometido, pendientes] = await Promise.all([
    saldosA(user, hoy),
    resumenCartera(user),
    comprometidoA(user, hasta),
    // Todos los pendientes del sistema, sin filtrar por cuentas asignadas.
    db.movimiento.count({ where: { estadoControl: "PENDIENTE" } }),
  ]);
  const grupos = agruparPorSociedad(saldos);
  const sociedades = [...new Set(grupos.map((g) => g.sociedad))];

  return (
    <>
      <PageHeader titulo="Tablero de control" descripcion={`Situación al ${fmtFecha(hoy)}.`}>
        {pendientes > 0 && (
          <Link href="/pendientes" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-sm text-amber-900 dark:text-amber-200">
            {pendientes} movimiento(s) pendiente(s) de control
          </Link>
        )}
      </PageHeader>

      {/* 1. Saldos del día */}
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-medium">Saldos del día</h2>
        {grupos.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay cuentas.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {sociedades.map((soc) => (
              <div key={soc} className="rounded-xl border p-5">
                <h3 className="font-medium">{soc}</h3>
                <div className="mt-3 grid gap-4">
                  {grupos
                    .filter((g) => g.sociedad === soc)
                    .map((g) => (
                      <div key={g.moneda}>
                        <p className="text-xs text-muted-foreground">Saldo {g.moneda === "ARS" ? "en pesos" : "en dólares"}</p>
                        <p className="text-2xl font-semibold"><M v={g.saldoReal} moneda={g.moneda} /></p>
                        {!g.pendientes.isZero() && (
                          <p className="text-xs text-amber-700 dark:text-amber-400">
                            Pendiente de control: {fmtImporte(g.pendientes, g.moneda)}
                          </p>
                        )}
                        {g.cuentas.length > 1 && (
                          <ul className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
                            {g.cuentas.map((c) => (
                              <li key={c.cuentaMonedaId} className="flex justify-between gap-2">
                                <span>{c.cuenta}</span>
                                <M v={c.saldoReal} moneda={c.moneda} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Saldo real: movimientos aprobados que ya impactaron en el banco (cheques solo si están imputados).
        </p>
      </section>

      {/* 2. Cheques en cartera */}
      <section className="mb-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-medium">Cheques en cartera</h2>
          <Link href="/cheques" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Ver cheques →</Link>
        </div>
        {cartera.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay cheques en cartera.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Sociedad</th>
                  <th className="px-4 py-2 text-right font-medium">Recibidos</th>
                  <th className="px-4 py-2 text-right font-medium">Emitidos</th>
                  <th className="px-4 py-2 text-right font-medium">Vencidos</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {cartera.map((r) => (
                  <tr key={r.sociedadId}>
                    <td className="px-4 py-3">
                      <Link href={`/cheques?sociedad=${r.sociedadId}`} className="font-medium underline-offset-4 hover:underline">{r.sociedad}</Link>
                    </td>
                    {(["recibidos", "emitidos"] as const).map((k) => (
                      <td key={k} className="px-4 py-3 text-right">
                        <div className="text-lg font-semibold tabular-nums">{r[k].cantidad}</div>
                        {r[k].ARS > 0 && <div className="text-xs tabular-nums text-muted-foreground">{fmtImporte(r[k].ARS, "ARS")}</div>}
                        {r[k].USD > 0 && <div className="text-xs tabular-nums text-muted-foreground">{fmtImporte(r[k].USD, "USD")}</div>}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      {r.vencidos > 0 ? (
                        <Badge variant="secondary" className="bg-red-500/15 text-red-800 dark:text-red-300">{r.vencidos}</Badge>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Plata necesaria */}
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">Posiciones al {fmtFecha(hasta)}</h2>
            <p className="text-sm text-muted-foreground">
              Compara lo que tenés que pagar hasta esa fecha (egresos comprometidos que todavía no se debitaron) con lo que hay hoy en el banco.
            </p>
          </div>
          <FiltrosAuto className="flex items-end gap-2">
            <FechaFiltro name="hasta" label="Fecha" value={hastaStr} />
          </FiltrosAuto>
        </div>
        {hasta < hoy ? (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Elegí una fecha de hoy en adelante.</p>
        ) : comprometido.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay cuentas.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {comprometido.filter((c) => !(c.egresos.total.isZero() && c.saldoHoy.isZero() && c.ingresos.isZero())).map((c) => {
              const diferencia = c.saldoHoy.minus(c.egresos.total);
              const conIngresos = diferencia.plus(c.ingresos);
              return (
                <div key={`${c.sociedadId}-${c.moneda}`} className="rounded-xl border p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-medium">{c.sociedad}</h3>
                    <span className="font-mono text-xs text-muted-foreground">{c.moneda}</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Egresos comprometidos</p>
                  <p className="text-2xl font-semibold"><M v={c.egresos.total} moneda={c.moneda} /></p>
                  <dl className="mt-3 grid gap-1 text-sm">
                    {[
                      ["Cheques emitidos sin debitar", c.egresos.cheques],
                      ["Cuotas de préstamos / leasing", c.egresos.cuotas],
                      ["Egresos con fecha futura", c.egresos.futuros],
                      ["Egresos pendientes de control", c.egresos.pendientes],
                    ].map(([k, v]) => (
                      <div key={k as string} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{k as string}</dt>
                        <dd className="whitespace-nowrap"><M v={v as Prisma.Decimal} moneda={c.moneda} /></dd>
                      </div>
                    ))}
                  </dl>
                  <dl className="mt-3 grid gap-1 border-t pt-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Saldo real hoy</dt>
                      <dd className="whitespace-nowrap"><M v={c.saldoHoy} moneda={c.moneda} /></dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Ingresos esperados</dt>
                      <dd className="whitespace-nowrap"><M v={c.ingresos} moneda={c.moneda} /></dd>
                    </div>
                  </dl>
                  <dl className="mt-3 grid gap-1 border-t pt-3 text-sm">
                    <Resultado
                      etiqueta={`${diferencia.isNegative() ? "Faltante" : "Sobrante"} solo con el saldo de hoy`}
                      v={diferencia}
                      moneda={c.moneda}
                      className="font-medium"
                    />
                    <Resultado
                      etiqueta={`${conIngresos.isNegative() ? "Faltante" : "Sobrante"} si entran los ingresos esperados`}
                      v={conIngresos}
                      moneda={c.moneda}
                    />
                  </dl>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

/** Faltante (rojo) o sobrante (verde) de una posición. */
function Resultado({ etiqueta, v, moneda, className }: { etiqueta: string; v: Prisma.Decimal; moneda: "ARS" | "USD"; className?: string }) {
  return (
    <div className={`flex justify-between gap-3 ${className ?? ""}`}>
      <dt>{etiqueta}</dt>
      <dd className="whitespace-nowrap">
        <M v={v.abs()} moneda={moneda} className={v.isNegative() ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"} />
      </dd>
    </div>
  );
}
