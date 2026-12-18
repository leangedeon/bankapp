import { readFile } from "node:fs/promises";
import path from "node:path";
import { getSessionUser } from "@/lib/auth/session";
import { puedeVerImagen } from "@/lib/ayuda";

/**
 * Capturas de la ayuda. No están en /public porque muestran pantallas a las
 * que no todos los roles acceden: se sirven con el mismo filtro que los textos.
 */
export async function GET(_req: Request, ctx: RouteContext<"/ayuda/img/[archivo]">) {
  const user = await getSessionUser();
  const id = /^([a-z0-9-]+)\.webp$/.exec((await ctx.params).archivo)?.[1];
  if (!user || !id || !puedeVerImagen(user, id)) return new Response("No encontrado", { status: 404 });
  const datos = await readFile(path.join(process.cwd(), "content/ayuda/img", `${id}.webp`)).catch(() => null);
  if (!datos) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(datos), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" },
  });
}
