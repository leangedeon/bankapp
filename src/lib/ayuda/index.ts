import "server-only";
import { puede } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";
import { CATEGORIAS } from "./contenido";
import type { Articulo, Bloque, Categoria, Para } from "./tipos";

type Usuario = Pick<SessionUser, "rol" | "veTablero">;

function visible(user: Usuario, para?: Para) {
  if (!para) return true;
  return Array.isArray(para) ? para.includes(user.rol) : puede(user, para);
}

/** La ayuda que le corresponde al usuario: sin artículos ni secciones de módulos a los que no accede. */
export function ayudaPara(user: Usuario): Categoria[] {
  return CATEGORIAS.map((c) => ({
    ...c,
    articulos: c.articulos
      .filter((a) => visible(user, a.para))
      .map((a) => ({ ...a, secciones: a.secciones.filter((s) => visible(user, s.para)) }))
      .filter((a) => a.secciones.length > 0),
  })).filter((c) => c.articulos.length > 0);
}

const imagenesDe = (b: Bloque) =>
  b.t === "img" ? [b.img.id] : b.t === "pasos" ? b.items.flatMap((i) => (typeof i === "string" ? [] : [i.img.id])) : [];

/** true si la imagen aparece en algún contenido que el usuario puede ver. */
export function puedeVerImagen(user: Usuario, id: string) {
  return ayudaPara(user).some((c) => c.articulos.some((a) => a.secciones.some((s) => s.bloques.some((b) => imagenesDe(b).includes(id)))));
}

// ───────────── Buscador ─────────────

export const sinFormato = (x: string) => x.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*|`/g, "");
const normalizar = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const palabras = (s: string) => normalizar(s).split(/[^a-z0-9]+/).filter(Boolean);

const VACIAS = new Set(
  "a al algo como con cual cuando de del donde el ella en es esta este esto hace hacer hago hay la las le lo los me mi mis no o para pero por porque puedo que quiero se si sin su sus te tengo un una uno y ya".split(" "),
);

/** Raíz aproximada, para que "pagos", "pagar" y "pagado" se encuentren entre sí. */
function raiz(w: string) {
  let r = w;
  if (r.length > 4) r = r.replace(/(es|s)$/, "");
  if (r.length > 4) r = r.replace(/(ando|iendo|ar|er|ir|ado|ada|ido|ida|cion|[aeo])$/, "");
  return r.length >= 3 ? r : w;
}

function distancia(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) fila[j] = Math.min(prev[j] + 1, fila[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = fila;
  }
  return prev[b.length];
}

function textoBloque(b: Bloque): string[] {
  switch (b.t) {
    case "p":
    case "nota":
      return [b.x];
    case "lista":
      return b.items;
    case "pasos":
      return b.items.flatMap((i) => (typeof i === "string" ? [i] : [i.x, ...(i.img.marcas ?? [])]));
    case "tabla":
      return b.filas.map((f) => f.join(" — "));
    case "img":
      return b.img.marcas ?? [];
  }
}

export type Resultado = { articulo: Articulo; categoria: string; seccion: { id: string; titulo: string } | null; extracto: string };
export type Busqueda = { resultados: Resultado[]; raices: string[]; corregida: string | null };

/** Busca en la ayuda visible para el usuario. Ignora acentos y plurales, y tolera errores de tipeo. */
export function buscarAyuda(user: Usuario, consulta: string): Busqueda {
  const docs = ayudaPara(user).flatMap((c) =>
    c.articulos.map((a) => ({
      a,
      categoria: c.titulo,
      titulo: palabras(a.titulo),
      claves: palabras(`${a.claves ?? ""} ${a.resumen} ${c.titulo}`),
      secciones: a.secciones.map((s) => {
        const textos = s.bloques.flatMap(textoBloque).map(sinFormato);
        return { s, titulo: palabras(s.titulo), textos, cuerpo: palabras(textos.join(" ")) };
      }),
    })),
  );

  const originales = palabras(consulta.slice(0, 100));
  const utiles = originales.filter((w) => !VACIAS.has(w));
  const buscadas = [...new Set(utiles.length ? utiles : originales)];
  if (buscadas.length === 0) return { resultados: [], raices: [], corregida: null };

  // Una palabra que no está en ningún lado se reemplaza por la más parecida.
  const vocabulario = new Set(docs.flatMap((d) => [...d.titulo, ...d.claves, ...d.secciones.flatMap((s) => [...s.titulo, ...s.cuerpo])]));
  const vocab = [...vocabulario];
  let huboCorreccion = false;
  const finales = buscadas.map((w) => {
    const r = raiz(w);
    if (w.length < 4 || vocab.some((v) => v.startsWith(r))) return w;
    const max = w.length < 7 ? 1 : 2;
    let mejor = w;
    let menor = max + 1;
    for (const v of vocab) {
      if (Math.abs(v.length - w.length) > max) continue;
      const d = distancia(w, v);
      if (d < menor) [mejor, menor] = [v, d];
    }
    if (mejor !== w) huboCorreccion = true;
    return mejor;
  });
  const raices = finales.map(raiz);

  const tiene = (ws: string[], r: string) => ws.some((w) => w.startsWith(r));
  const puntuados = docs
    .map((d) => {
      let puntos = 0;
      let encontradas = 0;
      for (const r of raices) {
        const enTitulo = tiene(d.titulo, r) ? 12 : 0;
        const enClaves = tiene(d.claves, r) ? 6 : 0;
        const enSubtitulos = d.secciones.some((s) => tiene(s.titulo, r)) ? 5 : 0;
        const veces = d.secciones.reduce((n, s) => n + s.cuerpo.filter((w) => w.startsWith(r)).length, 0);
        const total = enTitulo + enClaves + enSubtitulos + Math.min(veces, 4);
        if (total) encontradas++;
        puntos += total;
      }
      const secciones = d.secciones
        .map((s) => ({ ...s, n: raices.reduce((n, r) => n + (tiene(s.titulo, r) ? 4 : 0) + (tiene(s.cuerpo, r) ? 2 : 0), 0) }))
        .sort((x, y) => y.n - x.n);
      return { d, puntos, encontradas, mejor: secciones[0] };
    })
    .filter((x) => x.encontradas > 0);

  const maximo = Math.max(0, ...puntuados.map((x) => x.encontradas));
  const resultados = puntuados
    .filter((x) => x.encontradas === maximo)
    .sort((x, y) => y.puntos - x.puntos)
    .slice(0, 15)
    .map<Resultado>(({ d, mejor }) => {
      const conTexto = mejor.n > 0;
      const frase = mejor.textos.map((t) => ({ t, n: raices.filter((r) => tiene(palabras(t), r)).length })).sort((x, y) => y.n - x.n)[0];
      return {
        articulo: d.a,
        categoria: d.categoria,
        seccion: conTexto ? { id: mejor.s.id, titulo: mejor.s.titulo } : null,
        extracto: conTexto && frase?.n ? recortar(frase.t, raices) : d.a.resumen,
      };
    });
  return { resultados, raices, corregida: huboCorreccion ? finales.join(" ") : null };
}

function recortar(t: string, raices: string[], largo = 180) {
  if (t.length <= largo) return t;
  const pos = resaltar(t, raices)[0]?.marcado ? 0 : (resaltar(t, raices)[0]?.texto.length ?? 0);
  const ini = Math.max(0, Math.min(pos - 60, t.length - largo));
  const desde = ini === 0 ? 0 : t.indexOf(" ", ini) + 1;
  return `${desde > 0 ? "…" : ""}${t.slice(desde, desde + largo).replace(/\s\S*$/, "")}…`;
}

/** Parte el texto en tramos, marcando las palabras que coinciden con la búsqueda. */
export function resaltar(texto: string, raices: string[]) {
  const tramos: { texto: string; marcado: boolean }[] = [];
  for (const parte of texto.split(/([\p{L}\p{N}]+)/u)) {
    if (!parte) continue;
    const marcado = raices.some((r) => normalizar(parte).startsWith(r));
    const ultimo = tramos.at(-1);
    if (ultimo && ultimo.marcado === marcado) ultimo.texto += parte;
    else tramos.push({ texto: parte, marcado });
  }
  return tramos;
}
