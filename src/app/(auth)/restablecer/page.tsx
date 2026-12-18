import Link from "next/link";
import { RestablecerForm } from "./restablecer-form";

export default async function RestablecerPage({ searchParams }: PageProps<"/restablecer">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <div className="grid gap-4 text-sm">
        <p>El link no es válido.</p>
        <Link href="/recuperar" className="underline underline-offset-4">
          Pedir un link nuevo
        </Link>
      </div>
    );
  }
  return <RestablecerForm token={token} />;
}
