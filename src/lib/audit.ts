import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

export async function clientIp(): Promise<string | undefined> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined;
}

type AuditInput = {
  usuarioId: number | null;
  accion: string;
  entidad?: string;
  entidadId?: string | number;
  detalle?: Prisma.InputJsonValue;
};

/**
 * Registra una acción en el log de auditoría. Acepta un cliente de
 * transacción para que el registro quede atómico con el cambio.
 */
export async function audit(input: AuditInput, tx: Prisma.TransactionClient = db) {
  await tx.auditLog.create({
    data: {
      usuarioId: input.usuarioId,
      accion: input.accion,
      entidad: input.entidad,
      entidadId: input.entidadId != null ? String(input.entidadId) : undefined,
      detalle: input.detalle,
      ip: await clientIp(),
    },
  });
}

/** Como `audit`, pero no registra nada si el detalle de cambios está vacío. */
export async function auditCambios(
  input: AuditInput & { detalle: Record<string, unknown> },
  tx: Prisma.TransactionClient = db,
) {
  if (Object.keys(input.detalle).length === 0) return;
  await audit(input, tx);
}

/** Diferencias campo a campo: { campo: { antes, despues } }. */
export function diff<T extends object>(antes: T, despues: Partial<Record<keyof T, unknown>>) {
  const cambios: Record<string, { antes: Prisma.InputJsonValue | null; despues: Prisma.InputJsonValue | null }> = {};
  for (const k of Object.keys(despues) as (keyof T)[]) {
    const a = norm(antes[k]);
    const d = norm(despues[k]);
    if (JSON.stringify(a) !== JSON.stringify(d)) cambios[k as string] = { antes: a, despues: d };
  }
  return cambios;
}

function norm(v: unknown): Prisma.InputJsonValue | null {
  if (v instanceof Date) return v.toISOString();
  // Decimal → "1234.50" (mismo formato que devuelve el schema `importe`)
  if (v && typeof v === "object" && "toFixed" in v) return (v as { toFixed(n: number): string }).toFixed(2);
  return (v ?? null) as Prisma.InputJsonValue | null;
}
