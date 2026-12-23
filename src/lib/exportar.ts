/*
 * Exportación de cualquier pantalla a PDF o Excel (en el navegador, sin mandar
 * los datos a ningún lado).
 *
 * Se vuelve a pedir la misma pantalla con `?exportar=1` (los listados paginados
 * responden con todas las filas del filtro) y se lee su HTML: títulos, tablas,
 * listas de datos y textos. Así toda pantalla se puede exportar sin código
 * propio, con los mismos permisos y filtros.
 *
 * En el HTML:
 *   - `data-no-exportar`     no sale en PDF ni en Excel
 *   - clase `print:hidden`   no sale en ninguna salida, tampoco al imprimir
 *   - `data-exportar`        sale en PDF y Excel aunque no se imprima
 *   - <TablaExportable>      tabla oculta que reemplaza a un listado con tarjetas
 */

export type Celda = { texto: string; derecha?: boolean };
export type Bloque =
  | { tipo: "titulo"; texto: string }
  | { tipo: "texto"; texto: string }
  | { tipo: "tabla"; cabecera: string[]; derechas?: boolean[]; filas: Celda[][]; resaltadas: number[] };

export type Documento = { titulo: string; descripcion: string; filtros: string[]; bloques: Bloque[] };

const BLOQUES = "div,p,section,article,aside,header,table,dl,dt,dd,ul,ol,li,h1,h2,h3,h4,figure,details,form,fieldset";
const OMITIR = "script,style,template,svg,nav,button,input,select,textarea,noscript,.group\\/button,[data-no-exportar],.print\\:hidden:not([data-exportar])";

/** Duplicados para pantallas chicas ("xl:hidden"): el dato ya está en su propia columna. */
const soloChicas = (el: Element) => /(^|\s)(sm|md|lg|xl|2xl):hidden(\s|$)/.test(el.getAttribute("class") ?? "");
/** "Ver cheques →", "Ver movimiento #12": sirven para navegar, no son datos. */
const esAtajo = (el: Element) => el.tagName === "A" && /^\s*Ver\s/.test(el.textContent ?? "");
const omitida = (el: Element) => el.matches(OMITIR) || soloChicas(el) || esAtajo(el);
/** Contenedor que separa a sus hijos con espacio visual y no con texto. */
const separa = (el: Element) => /(^|\s)(inline-)?(flex|grid)(\s|$)/.test(el.getAttribute("class") ?? "");

const limpiar = (s: string) => s.replace(/\s+/g, " ").trim();

/** Texto de un elemento, con un salto de línea entre bloques. */
function textoDe(raiz: Element): string {
  const lineas = [""];
  const recorrerHijos = (el: Element) =>
    el.childNodes.forEach((h) => {
      if (separa(el)) lineas[lineas.length - 1] += " ";
      recorrer(h);
    });
  const recorrer = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      lineas[lineas.length - 1] += n.textContent ?? "";
      return;
    }
    if (!(n instanceof Element) || omitida(n)) return;
    const bloque = n.matches(BLOQUES) || n.matches("br") || /(^|\s)(block|flex|grid)(\s|$)/.test(n.getAttribute("class") ?? "");
    if (bloque) lineas.push("");
    recorrerHijos(n);
    if (bloque) lineas.push("");
  };
  recorrerHijos(raiz);
  return lineas.map(limpiar).filter(Boolean).join("\n");
}

function leerTabla(tabla: Element): Bloque | null {
  const cabecera: string[] = [];
  const columnas: boolean[] = []; // false: columna que no se exporta (acciones)
  tabla.querySelectorAll("thead tr:last-child > *").forEach((th) => {
    const va = !omitida(th);
    columnas.push(va);
    if (va) cabecera.push(textoDe(th).replace(/\n/g, " "));
  });
  const filas: Celda[][] = [];
  const resaltadas: number[] = [];
  tabla.querySelectorAll("tbody > tr, tfoot > tr").forEach((tr) => {
    if (omitida(tr)) return;
    const fila: Celda[] = [];
    let col = 0;
    for (const td of Array.from(tr.children)) {
      const ancho = Number(td.getAttribute("colspan")) || 1;
      if (columnas[col] !== false && !omitida(td)) {
        fila.push({ texto: textoDe(td), derecha: /(^|\s)text-right(\s|$)/.test(td.getAttribute("class") ?? "") });
        for (let i = 1; i < ancho; i++) if (columnas[col + i] !== false) fila.push({ texto: "" });
      }
      col += ancho;
    }
    if (!fila.some((c) => c.texto)) return;
    if (tr.parentElement?.tagName === "TFOOT" || /(^|\s)font-medium(\s|$)/.test(tr.getAttribute("class") ?? "")) resaltadas.push(filas.length);
    filas.push(cabecera.length ? fila.slice(0, cabecera.length) : fila);
  });
  // Columnas sin título ni datos (p.ej. la del link "Editar").
  for (let c = cabecera.length - 1; c >= 0; c--) {
    if (!cabecera[c] && filas.every((f) => !f[c]?.texto || f[c].texto === "Editar")) {
      cabecera.splice(c, 1);
      filas.forEach((f) => f.splice(c, 1));
    }
  }
  const derechas = cabecera.map((_, c) => filas.some((f) => f[c]?.derecha));
  return filas.length ? { tipo: "tabla", cabecera, derechas, filas, resaltadas } : null;
}

const sinTitulos = (filas: Celda[][]): Bloque => ({ tipo: "tabla", cabecera: [], filas, resaltadas: [] });

function leerDatos(dl: Element): Bloque | null {
  const filas: Celda[][] = [];
  dl.querySelectorAll("dt").forEach((dt) => {
    const valores: string[] = [];
    for (let n = dt.nextElementSibling; n?.tagName === "DD"; n = n.nextElementSibling) valores.push(textoDe(n));
    filas.push([{ texto: textoDe(dt) }, { texto: valores.join("\n") }]);
  });
  return filas.length ? sinTitulos(filas) : null;
}

/** Cada ítem es una fila; los importes van en su propia columna. */
function leerLista(lista: Element): Bloque | null {
  const filas: Celda[][] = [];
  for (const li of Array.from(lista.children)) {
    if (omitida(li)) continue;
    const lineas = textoDe(li).split("\n").filter(Boolean);
    const importes = lineas.filter((l) => leerValor(l)?.tipo === "importe");
    const resto = lineas.filter((l) => !importes.includes(l));
    if (lineas.length) filas.push([{ texto: resto.join("\n") }, ...importes.map((t) => ({ texto: t, derecha: true }))]);
  }
  return filas.length ? sinTitulos(filas) : null;
}

/** Campos de un formulario: etiqueta y valor cargado (nunca contraseñas). */
function leerCampos(form: Element, soloConValor: boolean): [string, string][] {
  const campos: [string, string][] = [];
  form.querySelectorAll("label").forEach((label) => {
    if (label.closest(OMITIR)) return;
    const interno = label.querySelector("input,select,textarea");
    const id = label.getAttribute("for");
    const destino = interno ?? (id ? form.querySelector(`[id="${CSS.escape(id)}"]`) : null);
    if (!destino) return;
    const etiqueta = textoDe(label).replace(/\n/g, " ");
    // Los campos propios tienen el control visible y, al lado, el que lleva el valor.
    const oculto = destino.parentElement?.parentElement?.querySelector("select") ?? null;
    const control = destino.tagName === "BUTTON" ? (destino.parentElement?.querySelector("select") ?? oculto) : destino;
    if (!control || control.getAttribute("type") === "password" || control.getAttribute("type") === "file") return;
    let valor = "";
    if (control instanceof HTMLSelectElement) valor = control.selectedOptions[0]?.value ? (control.selectedOptions[0].textContent ?? "") : "";
    else if (control instanceof HTMLInputElement && /checkbox|radio/.test(control.type)) valor = control.checked ? "Sí" : "";
    else if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) valor = control.value;
    valor = limpiar(valor);
    if (valor || !soloConValor) campos.push([etiqueta, valor || "—"]);
  });
  return campos;
}

export function leerPantalla(doc: Document): Documento {
  const main = doc.querySelector("main") ?? doc.body;
  const cab = main.querySelector("[data-cabecera]");
  const filtros = Array.from(main.querySelectorAll("form[data-filtros]")).flatMap((f) => leerCampos(f, true).map(([k, v]) => `${k}: ${v}`));
  const bloques: Bloque[] = [];
  const agregar = (b: Bloque | null) => b && bloques.push(b);

  const recorrer = (el: Element) => {
    if (el === cab || omitida(el) || el.matches("form[data-filtros]")) return;
    if (el.matches("table")) return void agregar(leerTabla(el));
    if (el.matches("dl")) return void agregar(leerDatos(el));
    if (el.matches("h1,h2,h3,h4,legend")) return void agregar({ tipo: "titulo", texto: textoDe(el).replace(/\n/g, " ") });
    if (el.matches("ul,ol") && !el.querySelector("table,dl")) return void agregar(leerLista(el));
    if (el.matches("form")) {
      const campos = leerCampos(el, false);
      if (campos.length) agregar(sinTitulos(campos.map(([k, v]) => [{ texto: k }, { texto: v }])));
      return;
    }
    if (el.querySelector(BLOQUES)) return Array.from(el.children).forEach(recorrer);
    const texto = textoDe(el);
    if (texto) agregar({ tipo: "texto", texto });
  };
  Array.from(main.children).forEach(recorrer);

  return {
    titulo: textoDe(cab?.querySelector("h1") ?? main.querySelector("h1") ?? doc.createElement("p")),
    descripcion: textoDe(cab?.querySelector("[data-descripcion]") ?? doc.createElement("p")).replace(/\n/g, " "),
    filtros,
    // Un título sin nada debajo no aporta (p.ej. el de un bloque de botones).
    bloques: bloques.filter((b, i) => b.tipo !== "titulo" || (b.texto && bloques[i + 1] && bloques[i + 1].tipo !== "titulo")),
  };
}

export type Valor = { tipo: "importe"; valor: number; moneda: "" | "$" | "US$" } | { tipo: "fecha"; valor: Date } | { tipo: "entero"; valor: number };

/** Reconoce importes ("−US$ 1.234,56"), fechas (con o sin el día de la semana) y enteros. */
export function leerValor(texto: string): Valor | null {
  const imp = /^([+−-]?)\s*(US\$|\$)?\s*([+−-]?)(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})$/.exec(texto);
  if (imp) {
    const n = Number(`${imp[4].replace(/\./g, "")}.${imp[5]}`);
    return { tipo: "importe", valor: /[−-]/.test(imp[1] + imp[3]) ? -n : n, moneda: (imp[2] ?? "") as "" | "$" | "US$" };
  }
  const f = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(?:lun|mar|mié|jue|vie|sáb|dom)[a-záé]*)?$/i.exec(texto);
  if (f) return { tipo: "fecha", valor: new Date(Date.UTC(Number(f[3]), Number(f[2]) - 1, Number(f[1]))) };
  if (/^(0|[1-9]\d{0,8})$/.test(texto)) return { tipo: "entero", valor: Number(texto) };
  return null;
}
