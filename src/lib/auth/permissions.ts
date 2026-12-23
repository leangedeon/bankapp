import type { Rol } from "@/generated/prisma/client";

/**
 * Matriz de permisos. Es la única fuente de verdad: la usan tanto la
 * navegación como los guards de páginas y server actions.
 */
export type Permiso =
  | "usuarios.gestionar"
  | "auditoria.ver"
  | "estructura.gestionar" // crear/editar sociedades y cuentas bancarias
  | "estructura.ver"
  | "cuentasContables.ver"
  | "cuentasContables.gestionar" // crear/editar: solo el administrador
  | "conciliacion.cerrar" // fijar la fecha de cierre
  | "movimientos.gestionar"
  | "pendientes.validar"
  | "tablero.ver"
  | "configuracion.gestionar";

const MATRIZ: Record<Permiso, Rol[]> = {
  "usuarios.gestionar": ["ADMINISTRADOR"],
  "auditoria.ver": ["ADMINISTRADOR"],
  "estructura.gestionar": ["ADMINISTRADOR"],
  "estructura.ver": ["ADMINISTRADOR", "TESORERO"],
  "cuentasContables.ver": ["ADMINISTRADOR", "TESORERO"],
  "cuentasContables.gestionar": ["ADMINISTRADOR"],
  "conciliacion.cerrar": ["ADMINISTRADOR", "TESORERO"],
  "movimientos.gestionar": ["ADMINISTRADOR", "TESORERO"],
  "pendientes.validar": ["ADMINISTRADOR", "TESORERO", "VALIDADOR"],
  "tablero.ver": ["ADMINISTRADOR", "TESORERO"],
  "configuracion.gestionar": ["ADMINISTRADOR"],
};

export function puede(user: { rol: Rol; veTablero: boolean }, permiso: Permiso): boolean {
  if (!MATRIZ[permiso].includes(user.rol)) return false;
  // El tablero además se habilita por usuario (el admin siempre lo ve).
  if (permiso === "tablero.ver" && user.rol !== "ADMINISTRADOR") return user.veTablero;
  return true;
}

export const ROL_LABEL: Record<Rol, string> = {
  TESORERO: "Tesorero",
  VALIDADOR: "Validador",
  ADMINISTRADOR: "Administrador",
};
