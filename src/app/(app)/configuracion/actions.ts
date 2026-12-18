"use server";

import { revalidatePath } from "next/cache";
import { requirePermiso } from "@/lib/auth/guards";
import { stat } from "node:fs/promises";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { archivosBackup, BACKUPS_HABILITADOS, guardarConfig, restauracionPendiente, rutaBackup, RESTAURACION_HABILITADA, solicitarBackup, solicitarRestauracion, versionActual } from "@/lib/configuracion";
import type { FormState } from "@/lib/forms";

export async function guardarBackup(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("configuracion.gestionar");
  if (!BACKUPS_HABILITADOS) return { error: "La gestión de backups no está habilitada." };
  const hora = Number(fd.get("hora"));
  const dias = Number(fd.get("retencion"));
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) return { error: "Elegí una hora entre 0 y 23." };
  if (!Number.isInteger(dias) || dias < 1 || dias > 3650) return { error: "La retención debe ser de 1 a 3650 días." };
  const cambios = await guardarConfig(user, { "backup.hora": hora, "backup.retencion_dias": dias });
  revalidatePath("/configuracion");
  return { ok: true, message: Object.keys(cambios).length ? "Configuración guardada." : "No hubo cambios." };
}

export async function backupAhora(): Promise<FormState> {
  const user = await requirePermiso("configuracion.gestionar");
  if (!BACKUPS_HABILITADOS) return { error: "La gestión de backups no está habilitada." };
  await solicitarBackup(user);
  revalidatePath("/configuracion");
  return { ok: true };
}

/** Pide restaurar un backup como base productiva (requiere contraseña y confirmación escrita). */
export async function restaurarBackup(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("configuracion.gestionar");
  if (!BACKUPS_HABILITADOS) return { error: "La gestión de backups no está habilitada." };
  if (!RESTAURACION_HABILITADA) return { error: "La restauración de backups no está habilitada." };
  const archivo = String(fd.get("archivo") ?? "");
  const ruta = rutaBackup(archivo);
  if (!ruta || !(await stat(ruta).catch(() => null))?.isFile()) return { error: "El backup no existe." };
  const info = (await archivosBackup())?.find((x) => x.nombre === archivo);
  if (!info?.version || info.version !== (await versionActual())) return { error: "Ese backup es de otra versión del sistema y no se puede restaurar." };
  if (String(fd.get("confirmacion") ?? "").trim().toUpperCase() !== "RESTAURAR") return { error: "Escribí RESTAURAR para confirmar." };
  const u = await db.usuario.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!u || !(await verifyPassword(String(fd.get("password") ?? ""), u.passwordHash))) return { error: "La contraseña no es correcta." };
  if (await restauracionPendiente()) return { error: "Ya hay una restauración en curso." };
  await solicitarRestauracion(user, archivo);
  revalidatePath("/configuracion");
  return { ok: true, message: "Restauración solicitada. Se ejecuta en menos de un minuto." };
}
