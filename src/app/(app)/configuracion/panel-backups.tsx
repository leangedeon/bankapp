import { CircleCheck, Download, HardDrive } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { archivosBackup, backupSolicitado, leerConfig, RESTAURACION_HABILITADA, masViejoQue, restauracionPendiente, ultimaRestauracion, versionActual } from "@/lib/configuracion";
import { db } from "@/lib/db";
import { fmtFechaHora } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BackupAhora, BackupForm } from "./backup-form";
import { CarpetaBackups } from "./carpeta-backups";
import { BackupEnCurso, RestauracionEnCurso } from "./en-curso";
import { RestaurarDialog } from "./restaurar-dialog";

const HORAS_ALERTA = 26;

function tamaño(bytes: number | bigint | null) {
  if (bytes == null) return "—";
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1).replace(".", ",")} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1).replace(".", ",")} MB`;
  return `${(n / 1024 ** 3).toFixed(2).replace(".", ",")} GB`;
}

/** "9/12 13:19" a partir de bankapp-20261209-131941.dump */
function fechaDeArchivo(nombre: string) {
  const m = nombre.match(/^bankapp-\d{4}(\d{2})(\d{2})-(\d{2})(\d{2})/);
  return m ? `${Number(m[2])}/${Number(m[1])} ${m[3]}:${m[4]}` : nombre;
}

function etiquetaCopiaPrevia(info?: { archivo: string; ok: boolean; usuario: string | null }) {
  if (!info) return "Copia previa a una restauración";
  const quien = info.usuario ? ` (pedido por ${info.usuario})` : "";
  return info.ok
    ? `Estado antes de restaurar el backup del ${fechaDeArchivo(info.archivo)}${quien}`
    : `Estado antes de un intento fallido de restaurar el backup del ${fechaDeArchivo(info.archivo)}${quien}`;
}

/** Gestión completa de backups. Se muestra solo si BACKUPS_HABILITADOS (src/lib/configuracion.ts). */
export async function PanelBackups() {
  const [config, todos, registros, solicitado, enCurso, restauracion, version] = await Promise.all([
    leerConfig(),
    archivosBackup(),
    db.backup.findMany({ orderBy: { fecha: "desc" }, take: 10 }),
    backupSolicitado(),
    restauracionPendiente(),
    ultimaRestauracion(),
    versionActual(),
  ]);
  // Solo se listan los backups de la versión actual del sistema (los únicos restaurables).
  // Con la restauración desactivada se listan todos (solo para descargar).
  const archivos = (RESTAURACION_HABILITADA ? todos?.filter((a) => a.version === version) : todos) ?? null;
  const ocultos = (todos?.length ?? 0) - (archivos?.length ?? 0);
  // Origen de cada archivo (para marcar las copias previas a una restauración).
  const origenes = new Map(
    (await db.backup.findMany({ where: { archivo: { in: (archivos ?? []).map((a) => a.nombre) } }, select: { archivo: true, origen: true } })).map(
      (b) => [b.archivo, b.origen],
    ),
  );
  // Para cada copia previa: qué backup se restauró, quién lo pidió y si funcionó (sale de la auditoría).
  const restauraciones = await db.auditLog.findMany({
    where: { accion: "backup.restaurar_resultado" },
    orderBy: { id: "desc" },
    select: { fecha: true, detalle: true, usuario: { select: { nombre: true } } },
  });
  // Backup que está como base productiva: el último restaurado con éxito (los intentos fallidos no lo cambian).
  const ultimaOk = restauraciones.find((r) => (r.detalle as { ok?: boolean } | null)?.ok);
  const productivo = ultimaOk ? ((ultimaOk.detalle as { archivo?: string }).archivo ?? null) : null;
  const copiaPrevia = new Map(
    restauraciones.flatMap((r) => {
      const d = r.detalle as { seguridad?: string | null; archivo?: string; ok?: boolean } | null;
      return d?.seguridad ? [[d.seguridad, { archivo: d.archivo ?? "", ok: !!d.ok, usuario: r.usuario?.nombre ?? null }] as const] : [];
    }),
  );
  const ultimoOk = registros.find((r) => r.ok);
  const atrasado = masViejoQue(ultimoOk?.fecha, HORAS_ALERTA);
  const ultimoError = registros[0] && !registros[0].ok ? registros[0] : null;

  return (
    <section className="grid gap-6 rounded-xl border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-medium">
            <HardDrive className="size-4" /> Backups de la base de datos
          </h2>
          <p className="text-sm text-muted-foreground">
            Copia completa de la base (incluye los PDF de extractos), restaurable con <code className="text-xs">pg_restore</code>.
          </p>
        </div>
        <BackupAhora solicitado={!!solicitado} />
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        <CarpetaBackups className="sm:col-span-2" />
        <div className={cn("rounded-lg border p-3", atrasado ? "border-red-500/40 bg-red-500/5" : "border-emerald-500/40")}>
          <dt className="text-xs text-muted-foreground">Último backup correcto</dt>
          <dd className={cn("mt-1 text-sm font-medium", atrasado ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400")}>
            {ultimoOk ? fmtFechaHora(ultimoOk.fecha) : "Nunca"}
          </dd>
          {atrasado && (
            <dd className="mt-1 text-xs text-red-700 dark:text-red-400">
              Hace más de {HORAS_ALERTA} h que no hay un backup correcto: revisá que el servicio de backups esté corriendo.
            </dd>
          )}
        </div>
      </dl>

      {solicitado && <BackupEnCurso />}
      {enCurso && <RestauracionEnCurso archivo={enCurso} />}
      {RESTAURACION_HABILITADA && !enCurso && restauracion && (
        <div
          className={cn(
            "rounded-lg border p-3 text-sm",
            restauracion.ok ? "border-emerald-500/40 bg-emerald-500/5" : "border-red-500/40 bg-red-500/5 text-red-800 dark:text-red-300",
          )}
        >
          <p>
            <strong>Última restauración:</strong> {restauracion.ok ? "correcta" : "no se realizó"} ·{" "}
            {fmtFechaHora(new Date(restauracion.fecha))}
            {restauracion.usuario && ` · pedida por ${restauracion.usuario}`}
          </p>
          <p className="text-xs">
            Backup: <span className="font-mono">{restauracion.archivo}</span>
            {restauracion.seguridad && (
              <>
                {" "}· Copia de seguridad previa: <span className="font-mono">{restauracion.seguridad}</span>
              </>
            )}
          </p>
          {restauracion.mensaje && <p className="mt-1 text-xs">{restauracion.mensaje}</p>}
        </div>
      )}

      {ultimoError && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/5 p-3 text-sm text-red-800 dark:text-red-300">
          El último intento falló ({fmtFechaHora(ultimoError.fecha)}): {ultimoError.mensaje}
        </p>
      )}

      <BackupForm hora={config["backup.hora"]} retencion={config["backup.retencion_dias"]} />

      <div className="grid gap-2">
        <h3 className="text-sm font-medium">{RESTAURACION_HABILITADA ? "Backups restaurables" : "Backups"}</h3>
        {archivos === null ? (
          <p className="text-sm text-muted-foreground">La aplicación no tiene acceso de lectura a la carpeta de backups.</p>
        ) : archivos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {RESTAURACION_HABILITADA ? "Todavía no hay backups de esta versión del sistema." : "Todavía no hay backups."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Archivo</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Tamaño</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {archivos.map((a, i) => (
                  <TableRow key={a.nombre} className={cn(a.nombre === productivo && "bg-emerald-500/5")}>
                    <TableCell className="whitespace-normal">
                      <div className="flex items-center gap-1.5 font-mono text-xs break-all">
                        {a.nombre === productivo && (
                          <CircleCheck
                            className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-label="Backup productivo"
                          />
                        )}
                        {a.nombre}
                      </div>
                      {(i === 0 || a.nombre === productivo || origenes.get(a.nombre) === "PRE_RESTAURACION") && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {a.nombre === productivo && ultimaOk && (
                            <Badge
                              variant="secondary"
                              className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                              title={`Restaurado como base productiva el ${fmtFechaHora(ultimaOk.fecha)}`}
                            >
                              Productivo
                            </Badge>
                          )}
                          {i === 0 && <Badge variant="secondary">Último</Badge>}
                          {origenes.get(a.nombre) === "PRE_RESTAURACION" && (
                            <Badge variant="secondary" className="h-auto rounded-md bg-amber-500/15 whitespace-normal text-amber-800 dark:text-amber-300">
                              {etiquetaCopiaPrevia(copiaPrevia.get(a.nombre))}
                            </Badge>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fmtFechaHora(a.fecha)}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums">{tamaño(a.bytes)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {RESTAURACION_HABILITADA && <RestaurarDialog archivo={a.nombre} fecha={fmtFechaHora(a.fecha)} deshabilitado={!!enCurso} />}
                      <a
                        href={`/configuracion/backups/${a.nombre}`}
                        aria-label={`Descargar ${a.nombre}`}
                        title="Descargar"
                        className="inline-flex size-8 items-center justify-center rounded-md align-middle hover:bg-accent"
                      >
                        <Download className="size-4" />
                      </a>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {ocultos > 0 && (
          <p className="text-xs text-muted-foreground">
            No se muestran {ocultos} backup(s) de versiones anteriores del sistema: no se pueden restaurar en esta versión, pero siguen en la
            carpeta del servidor.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Se borran solos los backups con más de {config["backup.retencion_dias"]} días. Conviene copiar periódicamente alguno fuera del servidor
          (descargándolo desde acá o con una tarea del sistema).
        </p>
      </div>

      {registros.length > 0 && (
        <details className="text-sm">
          <summary className="text-muted-foreground">Últimas ejecuciones</summary>
          <ul className="mt-2 grid gap-1 text-xs">
            {registros.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-3">
                <span className="tabular-nums">{fmtFechaHora(r.fecha)}</span>
                <span>{r.origen === "MANUAL" ? "Manual" : "Programado"}</span>
                <span className={r.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                  {r.ok ? `OK · ${tamaño(r.bytes)}` : `Error: ${r.mensaje}`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
