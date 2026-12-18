"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

/** Refresca la página cada `cada` ms mientras está montado (para ver el resultado de tareas en segundo plano). */
function useRefrescoPeriodico(cada = 3000) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), cada);
    return () => clearInterval(t);
  }, [router, cada]);
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
      <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-amber-700 dark:text-amber-400" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Aviso de restauración en curso: spinner y refresco hasta que termina. */
export function RestauracionEnCurso({ archivo }: { archivo: string }) {
  useRefrescoPeriodico();
  return (
    <Aviso>
      <strong>Restauración en curso</strong> del backup <span className="font-mono text-xs">{archivo}</span>. Tarda alrededor de un minuto; el
      resultado aparece acá automáticamente.
    </Aviso>
  );
}

/** Aviso de backup manual en curso: spinner y refresco hasta que aparece en la lista. */
export function BackupEnCurso() {
  useRefrescoPeriodico();
  return (
    <Aviso>
      <strong>Generando backup…</strong> Aparece en la lista automáticamente en unos segundos.
    </Aviso>
  );
}
