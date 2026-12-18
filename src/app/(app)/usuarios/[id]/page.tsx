import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { FormMessage } from "@/components/form";
import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { fmtFechaHora } from "@/lib/format";
import { idParam } from "@/lib/zod-helpers";
import { arbolParaAccesos } from "../arbol";
import { UsuarioForm } from "../usuario-form";
import { AccionesUsuario } from "./acciones";

export default async function UsuarioPage({ params, searchParams }: PageProps<"/usuarios/[id]">) {
  const admin = await requirePermiso("usuarios.gestionar");
  const id = idParam.safeParse((await params).id);
  if (!id.success) notFound();
  const { creado } = await searchParams;

  const usuario = await db.usuario.findUnique({
    where: { id: id.data },
    include: { accesos: true, _count: { select: { sesiones: { where: { expiraEn: { gt: new Date() } } } } } },
  });
  if (!usuario) notFound();
  const accesos = usuario.accesos.map((a) => a.cuentaMonedaId);

  return (
    <>
      <PageHeader
        titulo={usuario.nombre}
        descripcion={
          <>
            <Link href="/usuarios" className="underline-offset-4 hover:underline">Usuarios</Link>
            {" · "}Último ingreso: {fmtFechaHora(usuario.ultimoAcceso)}
            {" · "}
            <Link href={`/auditoria?usuario=${usuario.id}`} className="underline-offset-4 hover:underline">Ver actividad</Link>
          </>
        }
      />
      {creado === "1" && (
        <div className="mb-6 max-w-3xl">
          <FormMessage state={{ message: "Usuario creado." }} />
        </div>
      )}
      <div className="grid gap-10 xl:grid-cols-[1fr_300px]">
        <UsuarioForm
          esUnoMismo={usuario.id === admin.id}
          arbol={await arbolParaAccesos(accesos)}
          usuario={{
            id: usuario.id,
            nombre: usuario.nombre,
            email: usuario.email,
            rol: usuario.rol,
            veTablero: usuario.veTablero,
            activo: usuario.activo,
            accesos,
          }}
        />
        <AccionesUsuario id={usuario.id} sesionesAbiertas={usuario._count.sesiones} />
      </div>
    </>
  );
}
