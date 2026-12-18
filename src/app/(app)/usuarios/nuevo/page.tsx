import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { arbolParaAccesos } from "../arbol";
import { UsuarioForm } from "../usuario-form";

export default async function NuevoUsuarioPage() {
  await requirePermiso("usuarios.gestionar");
  return (
    <>
      <PageHeader
        titulo="Nuevo usuario"
        descripcion={<Link href="/usuarios" className="underline-offset-4 hover:underline">Usuarios</Link>}
      />
      <UsuarioForm arbol={await arbolParaAccesos()} />
    </>
  );
}
