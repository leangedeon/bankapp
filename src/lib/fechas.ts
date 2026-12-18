// Helpers puros para escribir y leer fechas como texto (usables en cliente y servidor).

/** "YYYY-MM-DD" → "dd/mm/aaaa" ("" si no es una fecha ISO). */
export function isoATexto(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/**
 * Lo escrito por el usuario → "YYYY-MM-DD", o "" si está incompleto o la fecha
 * no existe (31/02). Con `flexible` también acepta el año en dos dígitos
 * (5/3/27); mientras se escribe no, porque "18/11/20" puede ser el comienzo de 2027.
 */
export function textoAISO(texto: string, flexible = false) {
  const m = texto.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/);
  if (!m || (m[3].length === 2 && !flexible)) return "";
  const anio = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  if (anio < 1900 || anio > 2199) return "";
  const mes = Number(m[2]);
  const dia = Number(m[1]);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return "";
  return d.toISOString().slice(0, 10);
}

/** Acomoda lo que se va escribiendo: pone las barras solas y acepta pegar 18112027, 18-11-2027 o 2027-11-18. */
export function acomodarTexto(nuevo: string, anterior: string) {
  const iso = isoATexto(nuevo.trim());
  if (iso) return iso;
  let t = nuevo.replace(/[-.\s]/g, "/").replace(/[^\d/]/g, "").replace(/\/{2,}/g, "/");
  if (/^\d{5,8}$/.test(t)) t = `${t.slice(0, 2)}/${t.slice(2, 4)}/${t.slice(4)}`;
  // Solo al agregar al final: al borrar o corregir en el medio no se toca.
  else if (t.length > anterior.length && t.startsWith(anterior) && (/^\d{2}$/.test(t) || /^\d{1,2}\/\d{2}$/.test(t))) t += "/";
  return t.slice(0, 10);
}
