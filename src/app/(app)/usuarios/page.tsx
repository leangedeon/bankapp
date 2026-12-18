import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePermiso } from "@/lib/auth/guards";
import { ROL_LABEL } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { fmtFechaHora } from "@/lib/format";

export default async function UsuariosPage() {
  await requirePermiso("usuarios.gestionar");
  const usuarios = await db.usuario.findMany({
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
    include: { _count: { select: { accesos: true } } },
  });

  return (
    <>
      <PageHeader titulo="Usuarios y accesos" descripcion="Roles y sociedades/cuentas habilitadas por usuario.">
        <Link href="/usuarios/nuevo" className={buttonVariants()}>
          <Plus /> Nuevo usuario
        </Link>
      </PageHeader>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Accesos</TableHead>
              <TableHead>Último ingreso</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((u) => (
              <TableRow key={u.id} className={u.activo ? "" : "text-muted-foreground"}>
                <TableCell>
                  <Link href={`/usuarios/${u.id}`} className="font-medium underline-offset-4 hover:underline">
                    {u.nombre}
                  </Link>
                  {!u.activo && <Badge variant="secondary" className="ml-2">Inactivo</Badge>}
                </TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>
                  {ROL_LABEL[u.rol]}
                  {u.rol === "TESORERO" && u.veTablero && <span className="ml-1 text-xs text-muted-foreground">+ tablero</span>}
                </TableCell>
                <TableCell>{u.rol === "ADMINISTRADOR" ? "Todas" : `${u._count.accesos} cuenta(s)`}</TableCell>
                <TableCell className="text-sm">{fmtFechaHora(u.ultimoAcceso)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
