import Link from "next/link";

export default function SinPermisoPage() {
  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">Sin permiso</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Tu usuario no tiene acceso a esta sección. Si lo necesitás, pedíselo a un administrador.
      </p>
      <Link href="/" className="mt-4 inline-block text-sm underline underline-offset-4">
        Volver al inicio
      </Link>
    </div>
  );
}
