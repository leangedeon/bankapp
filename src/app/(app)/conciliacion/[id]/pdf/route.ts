import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { whereExtractoAcceso } from "@/lib/extractos/service";
import { audit } from "@/lib/audit";

/** Descarga del PDF original del extracto (con control de acceso). */
export async function GET(_req: Request, ctx: RouteContext<"/conciliacion/[id]/pdf">) {
  const user = await requirePermiso("movimientos.gestionar");
  const id = Number((await ctx.params).id);
  const e = Number.isInteger(id)
    ? await db.extracto.findFirst({ where: { id, ...(await whereExtractoAcceso(user)) }, select: { archivo: true, archivoNombre: true } })
    : null;
  if (!e) return new Response("No encontrado", { status: 404 });
  await audit({ usuarioId: user.id, accion: "extracto.descargar", entidad: "extracto", entidadId: id });
  return new Response(new Uint8Array(e.archivo), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${encodeURIComponent(e.archivoNombre)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
