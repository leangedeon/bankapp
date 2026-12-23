"use client";

import { useEffect, useState } from "react";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/** Imprimir la pantalla o bajarla en PDF o Excel. Va en el encabezado de todas las pantallas. */
export function Exportar() {
  const [ocupado, setOcupado] = useState<"pdf" | "excel" | null>(null);
  const [error, setError] = useState(false);
  const [impreso, setImpreso] = useState("");

  useEffect(() => {
    const poner = () => setImpreso(new Date().toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }));
    poner();
    window.addEventListener("beforeprint", poner);
    return () => window.removeEventListener("beforeprint", poner);
  }, []);

  const exportar = async (formato: "pdf" | "excel") => {
    setOcupado(formato);
    setError(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("exportar", "1");
      const r = await fetch(url, { headers: { Accept: "text/html" }, cache: "no-store" });
      if (!r.ok || r.redirected) throw new Error(`HTTP ${r.status}`);
      const [{ leerPantalla }, archivos] = await Promise.all([import("@/lib/exportar"), import("@/lib/exportar-archivos")]);
      const doc = leerPantalla(new DOMParser().parseFromString(await r.text(), "text/html"));
      await (formato === "pdf" ? archivos.descargarPdf(doc) : archivos.descargarExcel(doc));
    } catch (e) {
      console.error("[exportar]", e);
      setError(true);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1 print:hidden" role="group" aria-label="Imprimir y exportar">
        <Tooltip texto="Imprimir esta pantalla">
          <Button type="button" variant="ghost" size="sm" onClick={() => window.print()}>
            <Printer /> Imprimir
          </Button>
        </Tooltip>
        <Tooltip texto="Descargar en PDF, con todas las filas del filtro">
          <Button type="button" variant="ghost" size="sm" disabled={!!ocupado} onClick={() => exportar("pdf")}>
            <FileText /> {ocupado === "pdf" ? "Generando…" : "PDF"}
          </Button>
        </Tooltip>
        <Tooltip texto="Descargar en Excel, con todas las filas del filtro">
          <Button type="button" variant="ghost" size="sm" disabled={!!ocupado} onClick={() => exportar("excel")}>
            <FileSpreadsheet /> {ocupado === "excel" ? "Generando…" : "Excel"}
          </Button>
        </Tooltip>
        {error && <p role="alert" className="text-xs text-destructive">No se pudo exportar. Recargá la pantalla y probá de nuevo.</p>}
      </div>
      <p className="hidden text-xs text-muted-foreground print:block" suppressHydrationWarning>Impreso el {impreso}</p>
    </>
  );
}

/** Versión en tabla de un listado que en pantalla se ve como tarjetas: solo sale en PDF y Excel. */
export function TablaExportable({ columnas, filas }: { columnas: { label: string; derecha?: boolean }[]; filas: string[][] }) {
  if (filas.length === 0) return null;
  return (
    <div hidden>
      <table>
        <thead>
          <tr>{columnas.map((c) => <th key={c.label}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i}>
              {f.map((v, j) => <td key={j} className={columnas[j].derecha ? "text-right" : undefined}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
