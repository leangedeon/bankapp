import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./session";
import { puede, type Permiso } from "./permissions";

/** Exige sesión válida; si no hay, redirige al login. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Exige sesión y permiso; si falta el permiso redirige a /sin-permiso. */
export async function requirePermiso(permiso: Permiso): Promise<SessionUser> {
  const user = await requireUser();
  if (!puede(user, permiso)) redirect("/sin-permiso");
  return user;
}
