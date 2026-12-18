import type { Rol } from "@/generated/prisma/client";
import type { Permiso } from "@/lib/auth/permissions";

/**
 * Contenido de la ayuda. Los textos admiten un formato mínimo:
 *   **negrita**   `texto de pantalla`   [texto](slug) o [texto](slug#seccion)
 *
 * Visibilidad (`para`): sin valor, lo ven todos. Con un permiso, solo quien lo
 * tiene; con una lista de roles, solo esos. Se aplica al artículo entero o a
 * una sección, y también a sus imágenes y al buscador. Los links a artículos
 * que el usuario no puede ver se muestran como texto común.
 */
export type Para = Permiso | Rol[];

export type Imagen = {
  id: string; // archivo content/ayuda/img/<id>.webp
  alt: string;
  /** Explicación de los números dibujados sobre la captura, en orden. */
  marcas?: string[];
};

export type Paso = string | { x: string; img: Imagen };

export type Bloque =
  | { t: "p"; x: string }
  | { t: "pasos"; items: Paso[] }
  | { t: "lista"; items: string[] }
  | { t: "nota"; tono: "dato" | "ojo" | "consejo"; x: string }
  | { t: "tabla"; cab: string[]; filas: string[][] }
  | { t: "img"; img: Imagen };

export type Seccion = { id: string; titulo: string; bloques: Bloque[]; para?: Para };

export type Articulo = {
  slug: string;
  titulo: string;
  resumen: string;
  /** Otras palabras con las que alguien lo buscaría. */
  claves?: string;
  /** Pantalla del sistema de la que habla (botón "Ir a la pantalla"). */
  pantalla?: { href: string; nombre: string };
  para?: Para;
  secciones: Seccion[];
  ver?: string[]; // artículos relacionados
};

export type Categoria = { id: string; titulo: string; descripcion: string; icono: string; articulos: Articulo[] };

// Ayudas para escribir el contenido de forma compacta.
export const p = (x: string): Bloque => ({ t: "p", x });
export const pasos = (...items: Paso[]): Bloque => ({ t: "pasos", items });
export const lista = (...items: string[]): Bloque => ({ t: "lista", items });
export const dato = (x: string): Bloque => ({ t: "nota", tono: "dato", x });
export const ojo = (x: string): Bloque => ({ t: "nota", tono: "ojo", x });
export const consejo = (x: string): Bloque => ({ t: "nota", tono: "consejo", x });
export const tabla = (cab: string[], ...filas: string[][]): Bloque => ({ t: "tabla", cab, filas });
export const img = (id: string, alt: string, marcas?: string[]): Bloque => ({ t: "img", img: { id, alt, marcas } });
export const sec = (id: string, titulo: string, bloques: Bloque[], para?: Para): Seccion => ({ id, titulo, bloques, para });
