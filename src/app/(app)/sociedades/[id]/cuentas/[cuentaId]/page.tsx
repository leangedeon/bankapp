import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { requirePermiso } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { toInputDate, toInputImporte } from "@/lib/format";
import { idParam } from "@/lib/zod-helpers";
import { CuentaForm } from "../cuenta-form";

export default async function EditarCuentaPage({ params }: PageProps<"/sociedades/[id]/cuentas/[cuentaId]">) {
  await requirePermiso("estructura.gestionar");
  const p = await params;
  const sid = idParam.safeParse(p.id);
  const cid = idParam.safeParse(p.cuentaId);
  if (!sid.success || !cid.success) notFound();

  const cuenta = await db.cuentaBancaria.findFirst({
    where: { id: cid.data, sociedadId: sid.data },
    include: { sociedad: true, monedas: true },
  });
  if (!cuenta) notFound();

  const datos = (m: "ARS" | "USD") => {
    const x = cuenta.monedas.find((y) => y.moneda === m);
    return {
      habilitada: !!x?.activa,
      saldoInicial: x ? toInputImporte(x.saldoInicial) : "0,00",
      fechaSaldoInicial: x ? toInputDate(x.fechaSaldoInicial) : "",
    };
  };

  return (
    <>
      <PageHeader
        titulo={`${cuenta.banco} · ${cuenta.numero}`}
        descripcion={<Link href={`/sociedades/${cuenta.sociedadId}`} className="underline-offset-4 hover:underline">{cuenta.sociedad.nombre}</Link>}
      />
      <CuentaForm
        sociedadId={cuenta.sociedadId}
        cuenta={{
          id: cuenta.id,
          banco: cuenta.banco,
          numero: cuenta.numero,
          cbu: cuenta.cbu,
          alias: cuenta.alias,
          activa: cuenta.activa,
          monedas: { ARS: datos("ARS"), USD: datos("USD") },
        }}
      />
    </>
  );
}
