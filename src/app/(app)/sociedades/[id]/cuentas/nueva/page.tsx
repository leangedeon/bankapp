import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { idParam } from "@/lib/zod-helpers";
import { CuentaForm } from "../cuenta-form";

export default async function NuevaCuentaPage({ params }: PageProps<"/sociedades/[id]/cuentas/nueva">) {
  await requirePermiso("estructura.gestionar");
  const id = idParam.safeParse((await params).id);
  const sociedad = id.success ? await db.sociedad.findUnique({ where: { id: id.data } }) : null;
  if (!sociedad) notFound();
  return (
    <>
      <PageHeader
        titulo="Nueva cuenta bancaria"
        descripcion={<Link href={`/sociedades/${sociedad.id}`} className="underline-offset-4 hover:underline">{sociedad.nombre}</Link>}
      />
      <CuentaForm sociedadId={sociedad.id} />
    </>
  );
}
