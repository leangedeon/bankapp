// Página provisoria de la fase 0. En la fase 1 se reemplaza por el login
// y el layout autenticado.
const modulos = [
  "Movimientos",
  "Pendientes de control",
  "Cheques en cartera",
  "Compromisos (préstamos / leasing)",
  "Conciliación con extracto",
  "Consultas por cuenta contable",
  "Saldo proyectado",
  "Tablero de control",
  "Sociedades y cuentas",
  "Cuentas contables",
  "Usuarios y accesos",
  "Auditoría",
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Tesorería</h1>
      <p className="mt-2 text-muted-foreground">
        Control de ingresos y egresos · entorno base (fase 0)
      </p>

      <section className="mt-10">
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          Módulos planificados
        </h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {modulos.map((m) => (
            <li key={m} className="rounded-lg border px-4 py-3 text-sm">
              {m}
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10 text-sm text-muted-foreground">
        Estado del sistema:{" "}
        <a className="underline underline-offset-4" href="/api/health">
          /api/health
        </a>
      </p>
    </main>
  );
}
