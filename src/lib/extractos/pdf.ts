// Extracción de texto con posiciones desde un PDF digital (sin OCR, sin
// servicios externos). Devuelve las filas de cada página ordenadas de arriba
// hacia abajo, con sus fragmentos ordenados de izquierda a derecha.

export type Fragmento = { x: number; s: string };
export type Fila = { pagina: number; y: number; items: Fragmento[]; texto: string };

const TOLERANCIA_Y = 2;

export async function extraerFilas(data: Uint8Array): Promise<Fila[]> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // pdf.js transfiere (vacía) el buffer que recibe: se le pasa una copia para
  // no perder los bytes originales, que se guardan y se usan para el hash.
  const tarea = getDocument({ data: data.slice(), useSystemFonts: false });
  const doc = await tarea.promise;
  const filas: Fila[] = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const porY = new Map<number, Fragmento[]>();
      for (const it of tc.items) {
        if (!("str" in it) || !it.str.trim()) continue;
        const y = Math.round(it.transform[5]);
        const clave = [...porY.keys()].find((k) => Math.abs(k - y) <= TOLERANCIA_Y) ?? y;
        const lista = porY.get(clave) ?? [];
        lista.push({ x: Math.round(it.transform[4]), s: it.str.trim() });
        porY.set(clave, lista);
      }
      for (const [y, items] of [...porY.entries()].sort((a, b) => b[0] - a[0])) {
        items.sort((a, b) => a.x - b.x);
        filas.push({ pagina: p, y, items, texto: items.map((i) => i.s).join(" ") });
      }
    }
  } finally {
    await tarea.destroy();
  }
  return filas;
}
