import { NextResponse, type NextRequest } from "next/server";

// Chequeo optimista: solo mira si existe la cookie. La validación real de la
// sesión (y de permisos) se hace en el servidor con requireUser/requirePermiso.
const PUBLICAS = ["/login", "/recuperar", "/restablecer", "/api/health"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (!request.cookies.has("tes_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
