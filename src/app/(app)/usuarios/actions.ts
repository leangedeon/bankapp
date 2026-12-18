"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, auditCambios, diff } from "@/lib/audit";
import { requirePermiso } from "@/lib/auth/guards";
import { enviarLinkReset, hashPassword, passwordSchema } from "@/lib/auth/password";
import { zodErrors, type FormState } from "@/lib/forms";
import { esDuplicado } from "@/lib/prisma-errors";
import { checkbox, idParam, texto } from "@/lib/zod-helpers";

const baseSchema = z.object({
  nombre: texto("Ingresá el nombre", 120),
  email: z.email("Email inválido").transform((e) => e.toLowerCase()),
  rol: z.enum(["TESORERO", "VALIDADOR", "ADMINISTRADOR"], { error: "Elegí un rol" }),
  veTablero: checkbox,
  activo: checkbox,
  accesos: z.array(idParam),
});

export async function guardarUsuario(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requirePermiso("usuarios.gestionar");
  const id = fd.get("id") ? idParam.parse(fd.get("id")) : null;

  const parsed = baseSchema.safeParse({
    nombre: fd.get("nombre"),
    email: fd.get("email"),
    rol: fd.get("rol"),
    veTablero: fd.get("veTablero"),
    activo: id ? fd.get("activo") : "on",
    accesos: fd.getAll("acceso"),
  });
  if (!parsed.success) return zodErrors(parsed.error);
  const { accesos, ...datos } = parsed.data;

  // Reglas de negocio
  if (datos.rol === "ADMINISTRADOR") datos.veTablero = true; // el admin siempre ve el tablero
  if (datos.rol === "VALIDADOR") datos.veTablero = false; // el validador no tiene tablero
  const accesosFinales = datos.rol === "ADMINISTRADOR" ? [] : [...new Set(accesos)];

  let password: string | null = null;
  if (!id) {
    const p = passwordSchema.safeParse(fd.get("password"));
    if (!p.success) return { error: "Revisá los datos ingresados.", fieldErrors: { password: [p.error.issues[0].message] } };
    password = p.data;
  }

  if (id === admin.id && (datos.rol !== "ADMINISTRADOR" || !datos.activo)) {
    return { error: "No podés quitarte el rol de administrador ni desactivar tu propio usuario." };
  }

  let usuarioId: number;
  try {
    usuarioId = await db.$transaction(async (tx) => {
      if (id) {
        const antes = await tx.usuario.findUniqueOrThrow({ where: { id }, include: { accesos: true } });

        // Siempre debe quedar al menos un administrador activo.
        if (antes.rol === "ADMINISTRADOR" && antes.activo && (datos.rol !== "ADMINISTRADOR" || !datos.activo)) {
          const otros = await tx.usuario.count({ where: { rol: "ADMINISTRADOR", activo: true, id: { not: id } } });
          if (otros === 0) throw new ReglaError("Debe quedar al menos un administrador activo.");
        }

        await tx.usuario.update({ where: { id }, data: datos });
        await tx.usuarioAcceso.deleteMany({ where: { usuarioId: id } });
        if (accesosFinales.length)
          await tx.usuarioAcceso.createMany({ data: accesosFinales.map((cuentaMonedaId) => ({ usuarioId: id, cuentaMonedaId })) });

        // Si se desactiva o cambia el rol, se cierran sus sesiones.
        if (!datos.activo || antes.rol !== datos.rol) await tx.sesion.deleteMany({ where: { usuarioId: id } });

        const antesAccesos = antes.accesos.map((a) => a.cuentaMonedaId).sort((a, b) => a - b);
        const despuesAccesos = [...accesosFinales].sort((a, b) => a - b);
        const cambios = diff(antes, datos);
        const detalle = {
          ...cambios,
          ...(JSON.stringify(antesAccesos) !== JSON.stringify(despuesAccesos)
            ? { accesos: { antes: antesAccesos, despues: despuesAccesos } }
            : {}),
        };
        await auditCambios({ usuarioId: admin.id, accion: "usuario.editar", entidad: "usuario", entidadId: id, detalle }, tx);
        return id;
      }

      const u = await tx.usuario.create({
        data: {
          ...datos,
          passwordHash: await hashPassword(password!),
          accesos: { create: accesosFinales.map((cuentaMonedaId) => ({ cuentaMonedaId })) },
        },
      });
      await audit(
        { usuarioId: admin.id, accion: "usuario.crear", entidad: "usuario", entidadId: u.id, detalle: { ...datos, accesos: accesosFinales } },
        tx,
      );
      return u.id;
    });
  } catch (e) {
    if (e instanceof ReglaError) return { error: e.message };
    if (esDuplicado(e)) return { error: "Ya existe un usuario con ese email.", fieldErrors: { email: ["Email ya registrado"] } };
    throw e;
  }

  revalidatePath("/usuarios");
  if (!id) redirect(`/usuarios/${usuarioId}?creado=1`);
  return { ok: true, message: "Usuario actualizado." };
}

class ReglaError extends Error {}

/** El admin envía al usuario un link para que defina una nueva contraseña. */
export async function enviarResetUsuario(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requirePermiso("usuarios.gestionar");
  const id = idParam.parse(fd.get("id"));
  const u = await db.usuario.findUniqueOrThrow({ where: { id } });
  const { enviado } = await enviarLinkReset(u);
  await audit({ usuarioId: admin.id, accion: "usuario.reset_enviado", entidad: "usuario", entidadId: id });
  return enviado
    ? { ok: true, message: `Se envió el link a ${u.email}.` }
    : { error: "No se pudo enviar el email (SMTP sin configurar o con error). El link quedó en el log del servidor." };
}

/** Cierra todas las sesiones abiertas del usuario. */
export async function cerrarSesionesUsuario(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requirePermiso("usuarios.gestionar");
  const id = idParam.parse(fd.get("id"));
  const { count } = await db.sesion.deleteMany({ where: { usuarioId: id } });
  await audit({ usuarioId: admin.id, accion: "usuario.sesiones_cerradas", entidad: "usuario", entidadId: id, detalle: { cantidad: count } });
  return { ok: true, message: count ? `Se cerraron ${count} sesión(es).` : "No tenía sesiones abiertas." };
}
