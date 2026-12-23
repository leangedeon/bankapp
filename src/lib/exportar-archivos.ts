import type { Row } from "write-excel-file/browser";
import { APP_NOMBRE } from "@/lib/marca";
import { leerValor, type Celda, type Documento } from "@/lib/exportar";

// Se carga recién al exportar: las librerías de PDF y Excel no pesan en la app.

const ahora = () =>
  new Date().toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const nombreArchivo = (titulo: string, ext: string) => {
  const limpio = titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "");
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  return `${APP_NOMBRE}-${limpio || "pantalla"}-${hoy}.${ext}`;
};

export async function descargarExcel(d: Documento) {
  const { default: escribir } = await import("write-excel-file/browser");
  const filas: Row[] = [];
  const anchos: number[] = [];

  const celda = (c: Celda, negrita: boolean) => {
    const v = leerValor(c.texto);
    const comun = { fontWeight: negrita ? ("bold" as const) : undefined, alignVertical: "top" as const };
    if (v?.tipo === "importe") return { ...comun, type: Number, value: v.valor, format: v.moneda ? `"${v.moneda}" #,##0.00` : "#,##0.00" };
    if (v?.tipo === "fecha") return { ...comun, type: Date, value: v.valor, format: "dd/mm/yyyy" };
    // Un entero alineado a la derecha es una cantidad; si no, es un código y va como texto.
    if (v?.tipo === "entero" && c.derecha) return { ...comun, type: Number, value: v.valor, format: "0" };
    return { ...comun, type: String, value: c.texto, wrap: c.texto.includes("\n") || c.texto.length > 60, align: c.derecha ? ("right" as const) : undefined };
  };

  filas.push([{ type: String, value: d.titulo, fontWeight: "bold", fontSize: 14 }]);
  if (d.descripcion) filas.push([{ type: String, value: d.descripcion, textColor: "#475569" }]);
  if (d.filtros.length) filas.push([{ type: String, value: `Filtros: ${d.filtros.join(" · ")}`, textColor: "#475569" }]);
  filas.push([{ type: String, value: `Exportado de ${APP_NOMBRE} el ${ahora()}`, textColor: "#475569" }]);

  for (const b of d.bloques) {
    if (b.tipo === "titulo") filas.push([], [{ type: String, value: b.texto, fontWeight: "bold", fontSize: 12 }]);
    else if (b.tipo === "texto") for (const l of b.texto.split("\n")) filas.push([celda({ texto: l }, false) as Row[number]]);
    else {
      if (b.cabecera.length) {
        filas.push([]);
        filas.push(b.cabecera.map((t) => ({ type: String, value: t, fontWeight: "bold" as const, backgroundColor: "#E2E8F0" })));
      }
      b.filas.forEach((f, i) => filas.push(f.map((c) => (c.texto ? celda(c, b.resaltadas.includes(i)) : null)) as Row));
      for (const f of [b.cabecera.map((texto) => ({ texto })), ...b.filas]) {
        f.forEach((c, i) => (anchos[i] = Math.max(anchos[i] ?? 10, ...c.texto.split("\n").map((l) => l.length + 2))));
      }
    }
  }
  await escribir(filas, { columns: anchos.map((w) => ({ width: Math.min(w, 60) })), sheet: "Datos" }).toFile(nombreArchivo(d.titulo, "xlsx"));
}

/** La letra del PDF no tiene algunos signos que usa la pantalla. */
const paraPdf = (s: string) =>
  s
    .replace(/−/g, "-")
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/[^\n\u0020-\u00ff–—‘’“”•…€]/gu, "")
    .replace(/ {2,}/g, " ")
    .trim();

export async function descargarPdf(d: Documento) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const columnas = Math.max(0, ...d.bloques.map((b) => (b.tipo === "tabla" ? b.cabecera.length : 0)));
  const pdf = new jsPDF({ orientation: columnas > 5 ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const M = 12;
  const util = ancho - 2 * M;
  let y = 16;

  const escribir = (texto: string, tam: number, color: [number, number, number], negrita = false) => {
    pdf.setFont("helvetica", negrita ? "bold" : "normal").setFontSize(tam).setTextColor(...color);
    const renglon = tam * 0.45;
    for (const linea of pdf.splitTextToSize(paraPdf(texto), util) as string[]) {
      if (y > alto - 18) {
        pdf.addPage();
        y = 16;
      }
      pdf.text(linea, M, y);
      y += renglon;
    }
  };

  const GRIS: [number, number, number] = [71, 85, 105];
  escribir(d.titulo, 16, [6, 43, 102], true);
  if (d.descripcion) escribir(d.descripcion, 9, GRIS);
  if (d.filtros.length) escribir(`Filtros: ${d.filtros.join(" · ")}`, 9, GRIS);
  y += 2;

  for (const b of d.bloques) {
    if (b.tipo === "titulo") {
      y += 4;
      if (y > alto - 30) {
        pdf.addPage();
        y = 16;
      }
      escribir(b.texto, 11, [15, 23, 42], true);
    } else if (b.tipo === "texto") {
      escribir(b.texto, 9, [15, 23, 42]);
      y += 0.5;
    } else {
      autoTable(pdf, {
        startY: y,
        margin: { left: M, right: M, top: 14, bottom: 16 },
        head: b.cabecera.length ? [b.cabecera.map((t, j) => ({ content: paraPdf(t), styles: { halign: b.derechas?.[j] ? ("right" as const) : ("left" as const) } }))] : undefined,
        body: b.filas.map((f, i) =>
          f.map((c, j) => ({
            content: paraPdf(c.texto).replace(/\$ (?=\d)/g, "$\u00a0"), // el importe no se parte en dos renglones
            styles: {
              halign: c.derecha || (b.cabecera.length > 0 && leerValor(c.texto)?.tipo === "importe") ? ("right" as const) : ("left" as const),
              fontStyle: b.resaltadas.includes(i) || (!b.cabecera.length && j === 0 && f.length === 2 && !f[1].derecha) ? ("bold" as const) : ("normal" as const),
            },
          })),
        ),
        theme: b.cabecera.length ? "striped" : "plain",
        styles: { font: "helvetica", fontSize: columnas > 9 ? 7 : 8, cellPadding: 1.6, textColor: [15, 23, 42], overflow: "linebreak" },
        headStyles: { fillColor: [6, 43, 102], textColor: 255 },
        rowPageBreak: "avoid",
      });
      y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
    }
  }

  const paginas = pdf.getNumberOfPages();
  const pie = `${APP_NOMBRE} · ${ahora()}`;
  for (let p = 1; p <= paginas; p++) {
    pdf.setPage(p);
    pdf.setFont("helvetica", "normal").setFontSize(8).setTextColor(...GRIS);
    pdf.text(pie, M, alto - 8);
    pdf.text(`Página ${p} de ${paginas}`, ancho - M, alto - 8, { align: "right" });
  }
  pdf.save(nombreArchivo(d.titulo, "pdf"));
}
