"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, auditCambios, diff } from "@/lib/audit";
import { requirePermiso } from "@/lib/auth/guards";
import { conCierre, verificarCierre } from "@/lib/cierre";
import { zodErrors, type FormState } from "@/lib/forms";
import { esDuplicado } from "@/lib/prisma-errors";
import { cbuOpcional, checkbox, cuitOpcional, fecha, idParam, importe, texto, textoOpcional } from "@/lib/zod-helpers";
import type { Moneda } from "@/generated/prisma/client";

// ───────────── Sociedades ─────────────

const sociedadSchema = z.object({
  nombre: texto("Ingresá el nombre", 150),
  cuit: cuitOpcional,
  activa: checkbox,
});

export async function guardarSociedad(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("estructura.gestionar");
  const id = fd.get("id") ? idParam.parse(fd.get("id")) : null;
  const parsed = sociedadSchema.safeParse({
    nombre: fd.get("nombre"),
    cuit: fd.get("cuit") ?? undefined,
    activa: id ? fd.get("activa") : "on",
  });
  if (!parsed.success) return zodErrors(parsed.error);
  const data = parsed.data;

  let sociedadId: number;
  try {
    sociedadId = await db.$transaction(async (tx) => {
      if (id) {
        const antes = await tx.sociedad.findUniqueOrThrow({ where: { id } });
        await tx.sociedad.update({ where: { id }, data });
        await auditCambios({ usuarioId: user.id, accion: "sociedad.editar", entidad: "sociedad", entidadId: id, detalle: diff(antes, data) }, tx);
        return id;
      }
      const s = await tx.sociedad.create({ data });
      await audit({ usuarioId: user.id, accion: "sociedad.crear", entidad: "sociedad", entidadId: s.id, detalle: data }, tx);
      return s.id;
    });
  } catch (e) {
    if (esDuplicado(e)) return { error: "Ya existe una sociedad con ese nombre o CUIT." };
    throw e;
  }

  revalidatePath("/sociedades");
  if (!id) redirect(`/sociedades/${sociedadId}`);
  return { ok: true, message: "Sociedad actualizada." };
}

// ───────────── Cuentas bancarias ─────────────

const MONEDAS: Moneda[] = ["ARS", "USD"];

const monedaSchema = z.discriminatedUnion("habilitada", [
  z.object({ habilitada: z.literal(false) }),
  z.object({ habilitada: z.literal(true), saldoInicial: importe, fechaSaldoInicial: fecha }),
]);

const cuentaSchema = z.object({
  banco: texto("Ingresá el banco", 100),
  numero: texto("Ingresá el número de cuenta", 50),
  cbu: cbuOpcional,
  alias: textoOpcional(50),
  activa: checkbox,
});

function leerMoneda(fd: FormData, m: Moneda) {
  return monedaSchema.safeParse({
    habilitada: fd.get(`${m}.habilitada`) === "on",
    saldoInicial: String(fd.get(`${m}.saldoInicial`) ?? "0") || "0",
    fechaSaldoInicial: fd.get(`${m}.fechaSaldoInicial`),
  });
}

export async function guardarCuenta(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePermiso("estructura.gestionar");
  const sociedadId = idParam.parse(fd.get("sociedadId"));
  const id = fd.get("id") ? idParam.parse(fd.get("id")) : null;

  const parsed = cuentaSchema.safeParse({
    banco: fd.get("banco"),
    numero: fd.get("numero"),
    cbu: fd.get("cbu") ?? undefined,
    alias: fd.get("alias") ?? undefined,
    activa: id ? fd.get("activa") : "on",
  });
  const fieldErrors: Record<string, string[]> = parsed.success ? {} : (zodErrors(parsed.error).fieldErrors as Record<string, string[]>);

  const monedas = {} as Record<Moneda, z.infer<typeof monedaSchema>>;
  for (const m of MONEDAS) {
    const r = leerMoneda(fd, m);
    if (!r.success) for (const i of r.error.issues) fieldErrors[`${m}.${i.path.join(".")}`] = [i.message];
    else monedas[m] = r.data;
  }
  if (!parsed.success || Object.keys(fieldErrors).length) return { error: "Revisá los datos ingresados.", fieldErrors };

  const existentes = id ? await db.cuentaMoneda.findMany({ where: { cuentaBancariaId: id } }) : [];
  const algunaActiva = MONEDAS.some((m) => monedas[m].habilitada);
  if (!algunaActiva) return { error: "La cuenta debe tener al menos una moneda (pesos o dólares)." };

  return conCierre(user, fd, async () => {
    // El saldo inicial es la base de todos los saldos: cambiarlo altera los períodos cerrados.
    await verificarCierre(
      existentes.flatMap((e) => {
        const datos = monedas[e.moneda];
        if (!datos.habilitada || !Object.keys(diff(e, { saldoInicial: datos.saldoInicial, fechaSaldoInicial: datos.fechaSaldoInicial })).length) return [];
        return [{ cuentaMonedaId: e.id, fechas: [datos.fechaSaldoInicial < e.fechaSaldoInicial ? datos.fechaSaldoInicial : e.fechaSaldoInicial] }];
      }),
    );
    try {
      await db.$transaction(async (tx) => {
        let cid: number;
        if (id) {
          const antes = await tx.cuentaBancaria.findUniqueOrThrow({ where: { id } });
          if (antes.sociedadId !== sociedadId) throw new Error("La cuenta no pertenece a la sociedad");
          await tx.cuentaBancaria.update({ where: { id }, data: parsed.data });
          await auditCambios({ usuarioId: user.id, accion: "cuenta.editar", entidad: "cuenta_bancaria", entidadId: id, detalle: diff(antes, parsed.data) }, tx);
          cid = id;
        } else {
          const c = await tx.cuentaBancaria.create({ data: { ...parsed.data, sociedadId } });
          await audit({ usuarioId: user.id, accion: "cuenta.crear", entidad: "cuenta_bancaria", entidadId: c.id, detalle: { ...parsed.data, sociedadId } }, tx);
          cid = c.id;
        }

        // Monedas: se crean, actualizan o desactivan (nunca se borran, porque
        // tendrán movimientos asociados).
        for (const m of MONEDAS) {
          const datos = monedas[m];
          const actual = existentes.find((e) => e.moneda === m);
          if (datos.habilitada) {
            const valores = { saldoInicial: datos.saldoInicial, fechaSaldoInicial: datos.fechaSaldoInicial, activa: true };
            if (actual) {
              const cambios = diff(actual, valores);
              if (Object.keys(cambios).length) {
                await tx.cuentaMoneda.update({ where: { id: actual.id }, data: valores });
                await auditCambios({ usuarioId: user.id, accion: "cuenta_moneda.editar", entidad: "cuenta_moneda", entidadId: actual.id, detalle: { moneda: m, ...cambios } }, tx);
              }
            } else {
              const nueva = await tx.cuentaMoneda.create({ data: { ...valores, moneda: m, cuentaBancariaId: cid } });
              await audit({ usuarioId: user.id, accion: "cuenta_moneda.crear", entidad: "cuenta_moneda", entidadId: nueva.id, detalle: { moneda: m, saldoInicial: datos.saldoInicial } }, tx);
            }
          } else if (actual?.activa) {
            await tx.cuentaMoneda.update({ where: { id: actual.id }, data: { activa: false } });
            await audit({ usuarioId: user.id, accion: "cuenta_moneda.desactivar", entidad: "cuenta_moneda", entidadId: actual.id, detalle: { moneda: m } }, tx);
          }
        }
      });
    } catch (e) {
      if (esDuplicado(e)) return { error: "Ya existe una cuenta con ese banco y número." };
      throw e;
    }

    revalidatePath(`/sociedades/${sociedadId}`);
    if (!id) redirect(`/sociedades/${sociedadId}`);
    return { ok: true, message: "Cuenta actualizada." };
  });
}
