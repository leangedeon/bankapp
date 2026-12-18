"use client";

import { useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";

const fmtTamano = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;

/**
 * Zona para elegir un PDF con un clic o arrastrándolo. El <input type="file">
 * nativo cubre toda la zona, invisible: él recibe el clic, el teclado y el
 * archivo soltado, y viaja en el formulario.
 */
export function ArchivoPdf({ id, name, required, maxMB }: { id?: string; name: string; required?: boolean; maxMB: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<{ nombre: string; tamano: number } | null>(null);
  const [error, setError] = useState("");
  const [arrastrando, setArrastrando] = useState(false);

  const revisar = () => {
    const el = input.current;
    const f = el?.files?.[0];
    const problema = !f
      ? ""
      : f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)
        ? "El archivo no es un PDF."
        : f.size > maxMB * 1024 * 1024
          ? `El archivo supera los ${maxMB} MB.`
          : "";
    // Un archivo que no sirve no queda elegido.
    if (el && problema) el.value = "";
    setError(problema);
    setArchivo(f && !problema ? { nombre: f.name, tamano: f.size } : null);
    setArrastrando(false);
  };

  return (
    <div className="grid gap-1.5">
      <div
        className={cn(
          "relative flex min-h-24 items-center justify-center gap-3 rounded-xl border border-dashed border-input px-4 py-3 text-sm transition-colors hover:bg-muted/50 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-data-invalido:border-destructive",
          archivo && "justify-start border-solid",
          arrastrando && "border-primary bg-muted",
        )}
      >
        {archivo ? (
          <>
            <FileText className="size-6 shrink-0 text-muted-foreground" />
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-medium">{archivo.nombre}</span>
              <span className="text-xs text-muted-foreground">{fmtTamano(archivo.tamano)} · clic para cambiarlo</span>
            </span>
          </>
        ) : (
          <span className="grid justify-items-center gap-1 text-center">
            <Upload className="size-5 text-muted-foreground" />
            <span>
              {arrastrando ? "Soltá el archivo acá" : <><span className="font-medium">Elegí un PDF</span> o arrastralo acá</>}
            </span>
            <span className="text-xs text-muted-foreground">Hasta {maxMB} MB</span>
          </span>
        )}
        <input
          ref={input}
          id={id}
          name={name}
          type="file"
          accept="application/pdf,.pdf"
          required={required}
          onChange={revisar}
          onDragEnter={() => setArrastrando(true)}
          onDragLeave={() => setArrastrando(false)}
          onDrop={() => setArrastrando(false)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
        {archivo && (
          <button
            type="button"
            aria-label="Quitar archivo"
            onClick={() => {
              if (input.current) input.current.value = "";
              revisar();
              input.current?.focus();
            }}
            className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
