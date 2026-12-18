import { Logo } from "@/components/marca";
import { APP_DESCRIPCION } from "@/lib/marca";
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="flex justify-center">
            <Logo grande />
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{APP_DESCRIPCION}</p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">{children}</div>
      </div>
    </main>
  );
}
