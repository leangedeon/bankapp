"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BookOpen,
  Building,
  CalendarClock,
  ChartLine,
  CircleHelp,
  FileCheck,
  Gauge,
  Home,
  ListChecks,
  Receipt,
  BanknoteX,
  ScrollText,
  Settings,
  Sigma,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/nav";

const ICONS: Record<string, LucideIcon> = {
  home: Home,
  gauge: Gauge,
  "arrow-left-right": ArrowLeftRight,
  "list-checks": ListChecks,
  receipt: Receipt,
  "banknote-x": BanknoteX,
  "calendar-clock": CalendarClock,
  "chart-line": ChartLine,
  "file-check": FileCheck,
  sigma: Sigma,
  "trending-up": TrendingUp,
  building: Building,
  "book-open": BookOpen,
  users: Users,
  "scroll-text": ScrollText,
  settings: Settings,
  help: CircleHelp,
};

export function SidebarNav({ grupos }: { grupos: { titulo: string; items: NavItem[] }[] }) {
  const pathname = usePathname();
  return (
    <nav className="grid gap-5">
      {grupos.map((g) => (
        <div key={g.titulo} className="grid gap-0.5">
          <p className="px-2 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.titulo}</p>
          {g.items.map((item) => {
            const Icon = ICONS[item.icon] ?? Home;
            const activo = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const clases = cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
              activo ? "bg-accent font-medium text-accent-foreground" : "text-foreground/80 hover:bg-accent/60",
            );
            if (item.fase) {
              return (
                <Tooltip key={item.href} texto={`Disponible en la fase ${item.fase}`} className={cn(clases, "cursor-default opacity-45 hover:bg-transparent")}>
                  <Icon className="size-4" />
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[10px]">F{item.fase}</span>
                </Tooltip>
              );
            }
            return (
              <Link key={item.href} href={item.href} className={clases}>
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
