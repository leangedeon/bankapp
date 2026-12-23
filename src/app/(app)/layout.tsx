import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { AvisoCriticoHost } from "@/components/aviso-critico";
import { MenuMovil } from "@/components/menu-movil";
import { SidebarNav } from "@/components/sidebar-nav";
import { requireUser } from "@/lib/auth/guards";
import { puede, ROL_LABEL } from "@/lib/auth/permissions";
import { NAV } from "@/lib/nav";
import { logout } from "../(auth)/actions";
import { LogoLink } from "@/components/marca";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const grupos = NAV.map((g) => ({
    titulo: g.titulo,
    items: g.items.filter((i) => !i.permiso || puede(user, i.permiso)),
  })).filter((g) => g.items.length > 0);

  const contenido = (
    <>
      <SidebarNav grupos={grupos} />
      <div className="mt-auto grid gap-1 border-t pt-4">
        <Link href="/perfil" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent/60">
          <UserRound className="size-4" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{user.nombre}</span>
            <span className="block text-xs text-muted-foreground">{ROL_LABEL[user.rol]}</span>
          </span>
        </Link>
        <form action={logout}>
          <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground/80 hover:bg-accent/60">
            <LogOut className="size-4" />
            Cerrar sesión
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Móvil: barra superior con menú lateral desplegable */}
      <MenuMovil>{contenido}</MenuMovil>
      {/* Escritorio: sidebar fijo */}
      <aside className="hidden shrink-0 print:hidden! flex-col gap-6 border-r bg-muted/30 p-4 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:overflow-y-auto">
        <LogoLink className="px-2" />
        {contenido}
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">{children}</main>
      <AvisoCriticoHost />
    </div>
  );
}
