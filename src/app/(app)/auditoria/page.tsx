import Link from "next/link";
import { FiltrosAuto } from "@/components/filtros-form";
import { Buscador } from "@/components/buscador";
import { PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { fmtFechaHora } from "@/lib/format";
import { ACCION_LABEL, describirAuditoria, entidadHref, entidadTexto } from "@/lib/audit-texto";
import { Prisma } from "@/generated/prisma/client";

const POR_PAGINA = 50;
const selectCls =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function AuditoriaPage({ searchParams }: PageProps<"/auditoria">) {
  await requirePermiso("auditoria.ver");
  const sp = await searchParams;
  const usuario = str(sp.usuario);
  const accion = str(sp.accion);
  const desde = str(sp.desde);
  const hasta = str(sp.hasta);
  const q = str(sp.q).trim().slice(0, 100);
  const pagina = Math.max(1, Number(str(sp.pagina)) || 1);

  // Búsqueda por palabra clave: en la acción (código y texto legible), la
  // entidad, el usuario, la IP y el contenido del detalle (JSON).
  let idsBusqueda: bigint[] | null = null;
  if (q) {
    const patron = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const qn = q.toLowerCase();
    const accionesPorTexto = Object.entries(ACCION_LABEL)
      .filter(([, label]) => label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(qn.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
      .map(([codigo]) => codigo);
    const filas = await db.$queryRaw<{ id: bigint }[]>`
      SELECT a.id FROM audit_log a
      LEFT JOIN usuarios u ON u.id = a.usuario_id
      WHERE a.accion ILIKE ${patron}
         OR a.accion = ANY(${accionesPorTexto}::text[])
         OR a.entidad ILIKE ${patron}
         OR a.entidad_id = ${q}
         OR u.nombre ILIKE ${patron}
         OR u.email ILIKE ${patron}
         OR a.ip ILIKE ${patron}
         OR a.detalle::text ILIKE ${patron}
      ORDER BY a.id DESC
      LIMIT 5000`;
    idsBusqueda = filas.map((f) => f.id);
  }

  // Fechas en hora local de Argentina (UTC-3, sin horario de verano).
  const where: Prisma.AuditLogWhereInput = {
    ...(idsBusqueda ? { id: { in: idsBusqueda } } : {}),
    ...(usuario ? { usuarioId: Number(usuario) || -1 } : {}),
    ...(accion ? { accion: { startsWith: accion } } : {}),
    ...(desde || hasta
      ? {
          fecha: {
            ...(/^\d{4}-\d{2}-\d{2}$/.test(desde) ? { gte: new Date(`${desde}T00:00:00-03:00`) } : {}),
            ...(/^\d{4}-\d{2}-\d{2}$/.test(hasta) ? { lte: new Date(`${hasta}T23:59:59.999-03:00`) } : {}),
          },
        }
      : {}),
  };

  const [registros, total, usuarios, acciones] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { fecha: "desc" },
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      include: { usuario: { select: { nombre: true } } },
    }),
    db.auditLog.count({ where }),
    db.usuario.findMany({ select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
    db.auditLog.findMany({ distinct: ["accion"], select: { accion: true }, orderBy: { accion: "asc" } }),
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const qs = (p: number) => {
    const u = new URLSearchParams({ q, usuario, accion, desde, hasta, pagina: String(p) });
    for (const [k, v] of [...u.entries()]) if (!v) u.delete(k);
    return `/auditoria?${u}`;
  };

  return (
    <>
      <PageHeader titulo="Auditoría" descripcion="Registro de toda la actividad de los usuarios." />

      <FiltrosAuto className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid min-w-56 flex-1 gap-1.5 sm:max-w-sm">
          <Label htmlFor="q">Buscar</Label>
          <Buscador id="q" defaultValue={q} placeholder="Palabra clave: cheque, nombre, N° de movimiento…" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="usuario">Usuario</Label>
          <select id="usuario" name="usuario" defaultValue={usuario} className={selectCls}>
            <option value="">Todos</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>{u.nombre}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="accion">Acción</Label>
          <select id="accion" name="accion" defaultValue={accion} className={selectCls}>
            <option value="">Todas</option>
            {acciones.map((a) => (
              <option key={a.accion} value={a.accion}>{ACCION_LABEL[a.accion] ?? a.accion}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="desde">Desde</Label>
          <Input id="desde" name="desde" type="date" defaultValue={desde} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="hasta">Hasta</Label>
          <Input id="hasta" name="hasta" type="date" defaultValue={hasta} />
        </div>
        <Link href="/auditoria" className="pb-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline">Limpiar</Link>
      </FiltrosAuto>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-44">Fecha y hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead className="min-w-72">Actividad</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead className="hidden md:table-cell">IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {registros.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">Sin registros.</TableCell>
              </TableRow>
            )}
            {registros.map((r) => {
              // El JSON completo queda guardado (r.detalle); acá se muestra un resumen legible.
              const { titulo, extra } = describirAuditoria(r.accion, r.detalle);
              const ref = entidadTexto(r.entidad, r.entidadId);
              const href = entidadHref(r.entidad, r.entidadId);
              return (
                <TableRow key={String(r.id)}>
                  <TableCell className="whitespace-nowrap text-xs tabular-nums">{fmtFechaHora(r.fecha)}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.usuario?.nombre ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="max-w-md whitespace-normal">
                    <div className="text-sm">{titulo}</div>
                    {extra && <div className="line-clamp-2 text-xs text-muted-foreground" title={extra}>{extra}</div>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {ref ? href ? <Link href={href} className="underline-offset-4 hover:underline">{ref}</Link> : ref : "—"}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground md:table-cell">{r.ip ?? "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="mt-3 flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} registro(s)</span>
        <span className="flex items-center gap-3">
          {pagina > 1 && <Link href={qs(pagina - 1)} className="underline-offset-4 hover:underline">← Anterior</Link>}
          Página {pagina} de {paginas}
          {pagina < paginas && <Link href={qs(pagina + 1)} className="underline-offset-4 hover:underline">Siguiente →</Link>}
        </span>
      </div>
    </>
  );
}
