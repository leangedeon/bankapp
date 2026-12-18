import Link from "next/link";
import { APP_NOMBRE } from "@/lib/marca";
import { cn } from "@/lib/utils";

/** Logo (candado con banco) + nombre de la app ("Bank" azul, "App" verde agua). */
export function Logo({ className, grande }: { className?: string; grande?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-bold tracking-tight", grande ? "text-3xl" : "text-xl", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático, no necesita optimización */}
      <img src="/logo.svg" alt="" aria-hidden className={cn("shrink-0", grande ? "size-12" : "size-8")} />
      <span>
        <span className="text-[#0b3a82] dark:text-blue-200">Bank</span>
        <span className="text-[#0aa88f] dark:text-teal-300">App</span>
      </span>
    </span>
  );
}

export function LogoLink({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("rounded-md", className)} aria-label={`${APP_NOMBRE}: inicio`}>
      <Logo />
    </Link>
  );
}
