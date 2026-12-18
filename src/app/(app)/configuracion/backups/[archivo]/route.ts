import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { requirePermiso } from "@/lib/auth/guards";
import { audit } from "@/lib/audit";
import { BACKUPS_HABILITADOS, rutaBackup } from "@/lib/configuracion";

/** Descarga de un archivo de backup (solo administrador, queda auditada). */
export async function GET(_req: Request, ctx: RouteContext<"/configuracion/backups/[archivo]">) {
  const user = await requirePermiso("configuracion.gestionar");
  if (!BACKUPS_HABILITADOS) return new Response("No encontrado", { status: 404 });
  const nombre = (await ctx.params).archivo;
  const ruta = rutaBackup(nombre);
  const info = ruta ? await stat(ruta).catch(() => null) : null;
  if (!ruta || !info?.isFile()) return new Response("No encontrado", { status: 404 });
  await audit({ usuarioId: user.id, accion: "backup.descargar", detalle: { archivo: nombre } });
  return new Response(Readable.toWeb(createReadStream(ruta)) as ReadableStream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(info.size),
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
