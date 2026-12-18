import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { opcionesCuentas } from "@/lib/access";
import { fmtFecha, fmtImporte } from "@/lib/format";
import { nombreDia } from "@/lib/movimientos/labels";
import { agruparPorSociedad, fechaISO, finDeAnio, hoyDate, itemsProyectados, saldosA } from "@/lib/saldos";
import { cn } from "@/lib/utils";
import { esISO, FechaFiltro, FiltrosForm, SelectFiltro, str } from "../filtros";
import { Prisma } from "@/generated/prisma/client";

const ORIGEN_LABEL = { movimiento: "Movimiento futuro", cheque: "Cheque en cartera", pendiente: "Pendiente de control", cuota: "Cuota" } as const;

function Monto({ v, moneda, fuerte }: { v: Prisma.Decimal; moneda: "ARS" | "USD"; fuerte?: boolean }) {
  if (v.isZero() && !fuerte) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn("whitespace-nowrap tabular-nums", fuerte && "font-semibold", v.isNegative() && "text-red-700 dark:text-red-400")}>
      {fmtImporte(v, moneda)}
    </span>
  );
}

export default async function SaldoProyectadoPage({ searchParams }: PageProps<"/consultas/saldo-proyectado">) {
  const user = await requirePermiso("movimientos.gestionar");
  const sp = await searchParams;
  const fechaStr = esISO(str(sp.fecha)) ? str(sp.fecha) : fechaISO(finDeAnio());
  const cuenta = Number(str(sp.cuenta)) || undefined;
  const sociedad = Number(str(sp.sociedad)) || undefined;
  const x = new Date(`${fechaStr}T00:00:00Z`);
  const hoy = hoyDate();
  const futuro = x > hoy;

  const [opciones, saldos] = await Promise.all([opcionesCuentas(user), saldosA(user, x, { cuentaMonedaId: cuenta, sociedadId: sociedad })]);
  const sociedades = [...new Map(opciones.map((o) => [o.sociedadId, { id: o.sociedadId, label: o.sociedad }])).values()];
  const grupos = agruparPorSociedad(saldos);
  const items = cuenta && futuro ? await itemsProyectados(user, cuenta, x) : [];
  const saldoCuenta = cuenta ? saldos[0] : undefined;

  // Saldo general: suma de todas las cuentas listadas, por moneda (sin conversión).
  const CAMPOS = ["saldoReal", "futuros", "cheques", "cuotas", "pendientes", "proyectado"] as const;
  const general = (["ARS", "USD"] as const)
    .map((moneda) => {
      const ss = saldos.filter((x) => x.moneda === moneda);
      const tot = Object.fromEntries(CAMPOS.map((k) => [k, ss.reduce((a, x) => a.plus(x[k]), new Prisma.Decimal(0))])) as Record<
        (typeof CAMPOS)[number],
        Prisma.Decimal
      >;
      return { moneda, cuentas: ss.length, ...tot };
    })
    .filter((g) => g.cuentas > 0);

  return (
    <>
      <PageHeader
        titulo="Saldo proyectado"
        descripcion={
          futuro
            ? `Saldo real de hoy (${fmtFecha(hoy)}) más todo lo que impacta hasta el ${fmtFecha(x)}.`
            : `Fecha pasada o de hoy: se muestra el saldo real (histórico) al ${fmtFecha(x)}.`
        }
      />

      <FiltrosForm limpiar="/consultas/saldo-proyectado">
        <FechaFiltro name="fecha" label="Fecha" value={fechaStr} />
        <SelectFiltro
          name="sociedad"
          label="Sociedad"
          value={sociedad ? String(sociedad) : ""}
          todos="Todas"
          opciones={sociedades}
        />
        <SelectFiltro
          name="cuenta"
          label="Cuenta"
          value={cuenta ? String(cuenta) : ""}
          todos="Todas"
          opciones={opciones.map((o) => ({ id: o.id, label: o.label }))}
          className="min-w-72"
        />
      </FiltrosForm>

      {grupos.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay cuentas para mostrar.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cuenta</TableHead>
                <TableHead className="text-right">{futuro ? "Saldo real hoy" : `Saldo al ${fmtFecha(x)}`}</TableHead>
                {futuro && (
                  <>
                    <TableHead className="text-right">Mov. futuros</TableHead>
                    <TableHead className="text-right">Cheques</TableHead>
                    <TableHead className="text-right">Cuotas</TableHead>
                    <TableHead className="text-right">Pend. control</TableHead>
                    <TableHead className="text-right">Proyectado</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            {grupos.map((g) => (
              <TableBody key={`${g.sociedadId}-${g.moneda}`} className="border-b-2">
                {g.cuentas.map((s) => (
                  <TableRow key={s.cuentaMonedaId}>
                    <TableCell>
                      <Link
                        href={`/consultas/saldo-proyectado?fecha=${fechaStr}&cuenta=${s.cuentaMonedaId}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {s.sociedad} · {s.cuenta}
                      </Link>{" "}
                      <span className="font-mono text-xs text-muted-foreground">{s.moneda}</span>
                    </TableCell>
                    <TableCell className="text-right"><Monto v={s.saldoReal} moneda={s.moneda} fuerte /></TableCell>
                    {futuro && (
                      <>
                        <TableCell className="text-right"><Monto v={s.futuros} moneda={s.moneda} /></TableCell>
                        <TableCell className="text-right"><Monto v={s.cheques} moneda={s.moneda} /></TableCell>
                        <TableCell className="text-right"><Monto v={s.cuotas} moneda={s.moneda} /></TableCell>
                        <TableCell className="text-right"><Monto v={s.pendientes} moneda={s.moneda} /></TableCell>
                        <TableCell className="text-right"><Monto v={s.proyectado} moneda={s.moneda} fuerte /></TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
                {g.cuentas.length > 1 && (
                  <TableRow className="bg-muted/40 font-medium">
                    <TableCell>Total {g.sociedad} · {g.moneda}</TableCell>
                    <TableCell className="text-right"><Monto v={g.saldoReal} moneda={g.moneda} fuerte /></TableCell>
                    {futuro && (
                      <>
                        <TableCell colSpan={4} />
                        <TableCell className="text-right"><Monto v={g.proyectado} moneda={g.moneda} fuerte /></TableCell>
                      </>
                    )}
                  </TableRow>
                )}
              </TableBody>
            ))}
          </Table>
        </div>
      )}
      {futuro && grupos.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          Los pendientes de control se incluyen en el proyectado. Pesos y dólares no se suman entre sí.
        </p>
      )}

      {general.length > 0 && (
        <section className="mt-6 rounded-xl border bg-muted/20 p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-medium">Saldo general al {fmtFecha(x)}</h2>
            <p className="text-xs text-muted-foreground">
              {cuenta ? "Cuenta seleccionada" : sociedad ? "Todas las cuentas de la sociedad" : "Todas las cuentas"} · cada moneda por separado
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {general.map((g) => (
              <div key={g.moneda} className="rounded-lg border bg-background p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm text-muted-foreground">
                    {g.moneda === "ARS" ? "Pesos" : "Dólares"} · {g.cuentas} cuenta(s)
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">{g.moneda}</span>
                </div>
                <p className="mt-1 text-2xl">
                  <Monto v={futuro ? g.proyectado : g.saldoReal} moneda={g.moneda} fuerte />
                </p>
                <p className="text-xs text-muted-foreground">{futuro ? "Saldo proyectado" : "Saldo real"}</p>
                {futuro && (
                  <dl className="mt-3 grid gap-1 border-t pt-3 text-sm">
                    {(
                      [
                        ["Saldo real hoy", g.saldoReal],
                        ["Movimientos futuros", g.futuros],
                        ["Cheques en cartera", g.cheques],
                        ["Cuotas", g.cuotas],
                        ["Pendientes de control", g.pendientes],
                      ] as const
                    ).map(([label, v]) => (
                      <div key={label} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd><Monto v={v} moneda={g.moneda} /></dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {saldoCuenta && futuro && (
        <section className="mt-8">
          <h2 className="mb-1 font-medium">Detalle de {saldoCuenta.sociedad} · {saldoCuenta.cuenta} {saldoCuenta.moneda}</h2>
          <p className="mb-3 text-sm text-muted-foreground">Todo lo que falta impactar hasta el {fmtFecha(x)}, con el saldo acumulado.</p>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Origen</TableHead>
                  <TableHead>Detalle</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="bg-muted/40">
                  <TableCell colSpan={4}>Saldo real hoy</TableCell>
                  <TableCell className="text-right"><Monto v={saldoCuenta.saldoReal} moneda={saldoCuenta.moneda} fuerte /></TableCell>
                </TableRow>
                {(() => {
                  let acum = saldoCuenta.saldoReal;
                  return items.map((it, i) => {
                    acum = acum.plus(it.importe);
                    const vencido = it.fecha < hoy;
                    return (
                      <TableRow key={i}>
                        <TableCell className="whitespace-nowrap">
                          {fmtFecha(it.fecha)} <span className="text-xs text-muted-foreground">{nombreDia(it.fecha).slice(0, 3)}</span>
                          {vencido && <div className="text-xs text-amber-700 dark:text-amber-400">fecha pasada, sin impactar</div>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{ORIGEN_LABEL[it.origen]}</TableCell>
                        <TableCell>
                          <Link href={it.href} className="underline-offset-4 hover:underline">{it.detalle}</Link>
                        </TableCell>
                        <TableCell className="text-right"><Monto v={it.importe} moneda={saldoCuenta.moneda} /></TableCell>
                        <TableCell className="text-right"><Monto v={acum} moneda={saldoCuenta.moneda} fuerte /></TableCell>
                      </TableRow>
                    );
                  });
                })()}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={4}>Saldo proyectado al {fmtFecha(x)}</TableCell>
                  <TableCell className="text-right"><Monto v={saldoCuenta.proyectado} moneda={saldoCuenta.moneda} fuerte /></TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        </section>
      )}
    </>
  );
}

