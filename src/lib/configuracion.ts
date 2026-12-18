import "server-only";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Gestión de backups en la pantalla de Configuración. Oculta por ahora: solo
 * se muestra la ruta de la carpeta, y las acciones y descargas se rechazan. El
 * servicio de backups sigue funcionando; para mostrarla, poner en true.
 */
export const BACKUPS_HABILITADOS: boolean = false;

/**
 * Restaurar backups desde la pantalla de Configuración. Desactivado por ahora:
 * no se muestra el botón y la acción lo rechaza. El servicio de backups lo
 * sigue soportando; para habilitarlo, poner en true.
 */
export const RESTAURACION_HABILITADA = false;

/** Parámetros configurables, con su valor por defecto. */
export const DEFAULTS = {
  "backup.hora": Number(process.env.BACKUP_HOUR ?? 2),
  "backup.retencion_dias": Number(process.env.BACKUP_RETENTION_DAYS ?? 14),
} as const;
export type ClaveConfig = keyof typeof DEFAULTS;

export async function leerConfig(): Promise<{ [K in ClaveConfig]: number }> {
  const filas = await db.configuracion.findMany({ where: { clave: { in: Object.keys(DEFAULTS) } } });
  const res = { ...DEFAULTS } as { [K in ClaveConfig]: number };
  for (const f of filas) {
    const v = Number(f.valor);
    if (Number.isFinite(v)) res[f.clave as ClaveConfig] = v;
  }
  return res;
}

export async function guardarConfig(user: SessionUser, valores: Partial<{ [K in ClaveConfig]: number }>) {
  const antes = await leerConfig();
  const cambios: Record<string, { antes: number; despues: number }> = {};
  await db.$transaction(async (tx) => {
    for (const [clave, valor] of Object.entries(valores) as [ClaveConfig, number][]) {
      if (antes[clave] === valor) continue;
      cambios[clave] = { antes: antes[clave], despues: valor };
      await tx.configuracion.upsert({
        where: { clave },
        create: { clave, valor, actualizadoPorId: user.id },
        update: { valor, actualizadoPorId: user.id },
      });
    }
    if (Object.keys(cambios).length) await audit({ usuarioId: user.id, accion: "configuracion.editar", detalle: cambios }, tx);
  });
  return cambios;
}

// ───────────── Backups ─────────────

/** Carpeta donde la app ve los backups (montada de solo lectura en Docker). */
function carpetaLocal() {
  const p = process.env.BACKUP_PATH;
  return p ? path.resolve(p) : null;
}

/**
 * Carpeta de backups tal como la ve el servidor. En Docker viene de
 * BACKUP_DIR (.env del servidor); en desarrollo, la carpeta local.
 */
export function carpetaServidor() {
  const host = process.env.BACKUP_HOST_DIR?.trim();
  if (host) return { ruta: host, relativa: !path.isAbsolute(host) };
  const local = carpetaLocal();
  return local ? { ruta: local, relativa: false } : null;
}

/** true si la fecha es más vieja que `horas` (o no hay fecha). */
export function masViejoQue(fecha: Date | undefined, horas: number) {
  return !fecha || Date.now() - fecha.getTime() > horas * 3_600_000;
}

export const NOMBRE_BACKUP = /^bankapp-\d{8}-\d{6}\.dump$/;

/** version = última migración contenida en el backup (archivo `.version` que escribe el contenedor). */
export type ArchivoBackup = { nombre: string; bytes: number; fecha: Date; version: string | null };

/** Archivos de backup presentes en la carpeta (null si la app no tiene acceso a ella). */
export async function archivosBackup(): Promise<ArchivoBackup[] | null> {
  const dir = carpetaLocal();
  if (!dir) return null;
  try {
    const nombres = (await readdir(dir)).filter((n) => NOMBRE_BACKUP.test(n));
    const archivos = await Promise.all(
      nombres.map(async (nombre) => {
        const ruta = path.join(dir, nombre);
        const s = await stat(ruta);
        const version = (await readFile(`${ruta}.version`, "utf8").catch(() => "")).trim() || null;
        return { nombre, bytes: s.size, fecha: s.mtime, version };
      }),
    );
    return archivos.sort((a, b) => b.nombre.localeCompare(a.nombre));
  } catch {
    return null;
  }
}

/** Versión actual del sistema: última migración aplicada en la base. */
export async function versionActual() {
  const r = await db.$queryRaw<{ v: string | null }[]>`SELECT max(migration_name) AS v FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
  return r[0]?.v ?? null;
}

export function rutaBackup(nombre: string) {
  const dir = carpetaLocal();
  if (!dir || !NOMBRE_BACKUP.test(nombre)) return null;
  return path.join(dir, nombre);
}

export async function backupSolicitado() {
  return db.configuracion.findUnique({ where: { clave: "backup.solicitado" } });
}

/** Pide un backup manual: lo hace el contenedor de backups en menos de un minuto. */
export async function solicitarBackup(user: SessionUser) {
  const ahora = new Date().toISOString();
  await db.$transaction(async (tx) => {
    await tx.configuracion.upsert({
      where: { clave: "backup.solicitado" },
      create: { clave: "backup.solicitado", valor: ahora, actualizadoPorId: user.id },
      update: { valor: ahora, actualizadoPorId: user.id },
    });
    await audit({ usuarioId: user.id, accion: "backup.solicitar" }, tx);
  });
}

// ───────────── Restauración ─────────────

export type ResultadoRestauracion = { ok: boolean; archivo: string; seguridad: string | null; mensaje: string | null; fecha: string };

/** Restauración pedida y todavía no procesada por el contenedor de backups. */
export async function restauracionPendiente() {
  const r = await db.configuracion.findUnique({ where: { clave: "backup.restaurar" } });
  return r ? ((r.valor as { archivo: string }).archivo ?? null) : null;
}

/** Resultado de la última restauración (lo escribe el contenedor de backups). */
export async function ultimaRestauracion() {
  const r = await db.configuracion.findUnique({ where: { clave: "backup.restauracion" }, include: { actualizadoPor: { select: { nombre: true } } } });
  return r ? { ...(r.valor as ResultadoRestauracion), usuario: r.actualizadoPor?.nombre ?? null } : null;
}

/**
 * Pide restaurar un backup como base productiva. Lo ejecuta el contenedor de
 * backups: valida el archivo, hace un backup de seguridad y restaura.
 */
export async function solicitarRestauracion(user: SessionUser, archivo: string) {
  await db.$transaction(async (tx) => {
    await tx.configuracion.upsert({
      where: { clave: "backup.restaurar" },
      create: { clave: "backup.restaurar", valor: { archivo, usuarioId: user.id, solicitado: new Date().toISOString() }, actualizadoPorId: user.id },
      update: { valor: { archivo, usuarioId: user.id, solicitado: new Date().toISOString() }, actualizadoPorId: user.id },
    });
    await audit({ usuarioId: user.id, accion: "backup.restaurar_solicitado", entidad: "backup", detalle: { archivo } }, tx);
  });
}
