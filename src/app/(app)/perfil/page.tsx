import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/guards";
import { ROL_LABEL } from "@/lib/auth/permissions";
import { PasswordForm } from "./password-form";

export default async function PerfilPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader titulo="Mi perfil" descripcion={`${user.email} · ${ROL_LABEL[user.rol]}`} />
      <section className="max-w-sm">
        <h2 className="mb-3 font-medium">Cambiar contraseña</h2>
        <PasswordForm />
      </section>
    </>
  );
}
