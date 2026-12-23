/**
 * Clave para comparar nombres de clientes (usable en cliente y servidor): sin
 * acentos, mayúsculas, espacios ni signos. "Almacén El Trébol S.A." y
 * "almacen el trebol sa" son el mismo cliente.
 */
export function claveCliente(nombre: string) {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}
