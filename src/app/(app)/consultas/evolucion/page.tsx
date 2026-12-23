import Link from "next/link";
import { MultiFiltro } from "@/components/multi-filtro";
import { GraficoBarras, type SerieGrafico } from "@/components/grafico-barras";
import { PageHeader } from "@/components/page-header";
import { Selector } from "@/components/selector";
import { requirePermiso } from "@/lib/auth/guards";
import { opcionesCuentas } from "@/lib/access";
import { evolucionSaldos, MAX_DIAS, type Agrupacion } from "@/lib/evolucion";
import { fmtFecha } from "@/lib/format";
import { fechaISO, hoyDate } from "@/lib/saldos";
import { esISO, FechaFiltro, FiltrosForm, selectCls, str } from "../filtros";

const DIA = 86_400_000;
const lista = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : []).map(Number).filter((n) => Number.isInteger(n) && n > 0);

// Días hacia atrás (incluye hoy) y hacia adelante.
const PRESETS = [
  { atras: 30, adelante: 0, label: "Últimos 30 días" },
  { atras: 90, adelante: 0, label: "Últimos 90 días" },
  { atras: 365, adelante: 0, label: "Último año" },
  { atras: 1, adelante: 90, label: "Próximos 90 días" },
  { atras: 1, adelante: 365, label: "Próximo año" },
  { atras: 1, adelante: 730, label: "Próximos 2 años" },
];
// Al entrar: un mes de historia y un año de proyección.
const ATRAS = 30;
const ADELANTE = 365;

export default async function EvolucionPage({ searchParams }: PageProps<"/consultas/evolucion">) {
  const user = await requirePermiso("movimientos.gestionar");
  const sp = await searchParams;
  const hoy = hoyDate();
  const hastaStr0 = esISO(str(sp.hasta)) ? str(sp.hasta) : fechaISO(new Date(hoy.getTime() + ADELANTE * DIA));
  // Hasta hoy es saldo real; después, proyectado.
  const hasta = new Date(`${hastaStr0}T00:00:00Z`);
  const desdeStr0 = esISO(str(sp.desde)) ? str(sp.desde) : fechaISO(new Date(Math.min(hasta.getTime(), hoy.getTime()) - (ATRAS - 1) * DIA));
  let desde = new Date(`${desdeStr0}T00:00:00Z`);
  if (desde > hasta) desde = hasta;
  const recortado = (hasta.getTime() - desde.getTime()) / DIA + 1 > MAX_DIAS;
  if (recortado) desde = new Date(hasta.getTime() - (MAX_DIAS - 1) * DIA);
  const sociedades = lista(sp.soc);
  const cuentas = lista(sp.cta);
  const agrupar: Agrupacion = (["cuenta", "sociedad", "total"] as const).find((a) => a === str(sp.agrupar)) ?? "cuenta";

  const [opciones, { dias, series }] = await Promise.all([
    opcionesCuentas(user),
    evolucionSaldos(user, { desde, hasta, sociedades, cuentas, agrupar }),
  ]);

  const opcSociedades = [...new Map(opciones.map((o) => [o.sociedadId, { id: o.sociedadId, label: o.sociedad }])).values()];
  // Las cuentas se agrupan por sociedad y, si hay sociedades elegidas, solo se ofrecen las de esas.
  const opcCuentas = opcSociedades
    .filter((s) => sociedades.length === 0 || sociedades.includes(s.id))
    .map((s) => ({
      grupo: s.label,
      items: opciones.filter((o) => o.sociedadId === s.id).map((o) => ({ id: o.id, label: o.label.split(" · ").slice(1).join(" · ") })),
    }));

  const diasISO = dias.map(fechaISO);
  const porMoneda = (["ARS", "USD"] as const)
    .map((m) => {
      const ss = series.filter((s) => s.moneda === m);
      // Color fijo por entidad (su posición en la lista completa); si hay más de 8 entidades, por posición en lo mostrado.
      const porEntidad = ss.every((s) => s.orden < 8);
      const visibles = ss.slice(0, 8);
      return {
        moneda: m,
        ocultas: ss.length - visibles.length,
        series: visibles.map<SerieGrafico>((s, i) => ({ clave: s.clave, etiqueta: s.etiqueta, color: porEntidad ? s.orden : i, valores: s.valores })),
      };
    })
    .filter((g) => g.series.length > 0);

  const rango = (p: (typeof PRESETS)[number]) => ({
    desde: fechaISO(new Date(hoy.getTime() - (p.atras - 1) * DIA)),
    hasta: fechaISO(new Date(hoy.getTime() + p.adelante * DIA)),
  });
  const qsPreset = (p: (typeof PRESETS)[number]) => {
    const u = new URLSearchParams(rango(p));
    for (const s of sociedades) u.append("soc", String(s));
    for (const c of cuentas) u.append("cta", String(c));
    if (agrupar !== "cuenta") u.set("agrupar", agrupar);
    return `/consultas/evolucion?${u}`;
  };
  const esActual = (p: (typeof PRESETS)[number]) => rango(p).desde === fechaISO(desde) && rango(p).hasta === fechaISO(hasta);

  return (
    <>
      <PageHeader
        titulo="Evolución de saldos"
        descripcion="Saldo al cierre de cada período: real hasta hoy y proyectado después, con cuotas de compromisos, cheques en cartera, movimientos futuros y pendientes de control. Pesos y dólares por separado."
      />

      <FiltrosForm limpiar="/consultas/evolucion">
        <FechaFiltro name="desde" label="Desde" value={fechaISO(desde)} />
        <FechaFiltro name="hasta" label="Hasta" value={fechaISO(hasta)} />
        <MultiFiltro name="soc" label="Sociedades" todos="Todas" opciones={[{ items: opcSociedades }]} elegidos={sociedades} className={selectCls} />
        <MultiFiltro name="cta" label="Cuentas" todos="Todas" opciones={opcCuentas} elegidos={cuentas} className={selectCls} />
        <div className="grid gap-1.5">
          <label htmlFor="agrupar" className="text-sm leading-none font-medium">
            Ver por
          </label>
          <Selector
            id="agrupar" name="agrupar" defaultValue={agrupar}
            opciones={[{ id: "cuenta", label: "Cuenta" }, { id: "sociedad", label: "Sociedad" }, { id: "total", label: "Total" }]}
          />
        </div>
      </FiltrosForm>

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-1.5 text-xs print:hidden">
        <span className="text-muted-foreground">Rápido:</span>
        {PRESETS.map((p) => (
          <Link
            key={p.label}
            href={qsPreset(p)}
            className={`rounded-full border px-2.5 py-0.5 ${esActual(p) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {recortado && (
        <p className="mb-4 text-sm text-amber-700 dark:text-amber-400">El rango máximo es de 3 años: se muestra desde el {fmtFecha(desde)} hasta el {fmtFecha(hasta)}.</p>
      )}

      {porMoneda.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No hay cuentas para los filtros elegidos.</p>
      ) : (
        <div className="grid gap-6">
          {porMoneda.map((g) => (
            <div key={g.moneda} className="grid gap-2">
              <GraficoBarras
                titulo={g.moneda === "ARS" ? "Pesos (ARS)" : "Dólares (USD)"}
                monedaSerie={g.moneda}
                dias={diasISO}
                hoy={fechaISO(hoy)}
                series={g.series}
              />
              {g.ocultas > 0 && (
                <p className="text-xs text-muted-foreground">
                  Se muestran 8 series: hay {g.ocultas} más. Elegí menos cuentas o cambiá “Ver por” a Sociedad o Total.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
