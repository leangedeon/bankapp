import type { Permiso } from "@/lib/auth/permissions";

export type NavItem = {
  href: string;
  label: string;
  icon: string; // nombre del ícono de lucide (resuelto en el cliente)
  permiso?: Permiso;
  fase?: number; // módulo todavía no implementado
};

export const NAV: { titulo: string; items: NavItem[] }[] = [
  {
    titulo: "Operación",
    items: [
      { href: "/", label: "Inicio", icon: "home" },
      { href: "/tablero", label: "Tablero de control", icon: "gauge", permiso: "tablero.ver" },
      { href: "/movimientos", label: "Movimientos", icon: "arrow-left-right", permiso: "movimientos.gestionar" },
      { href: "/pendientes", label: "Pendientes de control", icon: "list-checks", permiso: "pendientes.validar" },
      { href: "/cheques", label: "Cheques", icon: "receipt", permiso: "movimientos.gestionar" },
      { href: "/seguimiento-rechazados", label: "Cheques rechazados", icon: "banknote-x", permiso: "movimientos.gestionar" },
      { href: "/compromisos", label: "Préstamos y leasing", icon: "calendar-clock", permiso: "movimientos.gestionar" },
      { href: "/conciliacion", label: "Conciliación", icon: "file-check", permiso: "movimientos.gestionar" },
    ],
  },
  {
    titulo: "Consultas",
    items: [
      { href: "/consultas/cuenta-contable", label: "Por cuenta contable", icon: "sigma", permiso: "movimientos.gestionar" },
      { href: "/consultas/saldo-proyectado", label: "Saldo proyectado", icon: "trending-up", permiso: "movimientos.gestionar" },
      { href: "/consultas/evolucion", label: "Evolución de saldos", icon: "chart-line", permiso: "movimientos.gestionar" },
    ],
  },
  {
    titulo: "Configuración",
    items: [
      { href: "/sociedades", label: "Sociedades y cuentas", icon: "building", permiso: "estructura.ver" },
      { href: "/cuentas-contables", label: "Cuentas contables", icon: "book-open", permiso: "cuentasContables.ver" },
      { href: "/usuarios", label: "Usuarios y accesos", icon: "users", permiso: "usuarios.gestionar" },
      { href: "/auditoria", label: "Auditoría", icon: "scroll-text", permiso: "auditoria.ver" },
      { href: "/configuracion", label: "Configuración", icon: "settings", permiso: "configuracion.gestionar" },
    ],
  },
  {
    titulo: "Soporte",
    // Sin permiso: la ven todos, pero el contenido se filtra según el rol (src/lib/ayuda).
    items: [{ href: "/ayuda", label: "Ayuda", icon: "help" }],
  },
];
