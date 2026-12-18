import { Mail } from "lucide-react";
import { estadoMail, PUERTO_DEFECTO, SERVIDOR_DEFECTO } from "@/lib/mail-config";
import { APP_NOMBRE } from "@/lib/marca";
import { CorreoForm } from "./correo-form";

/** Cuenta y servidor con los que el sistema envía los emails. */
export async function PanelCorreo() {
  const mail = await estadoMail();
  return (
    <section className="grid gap-4 rounded-lg border p-3">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <Mail className="size-4" /> Correo para los envíos
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          El sistema manda sus emails desde esta cuenta. La clave no es la de tu Gmail: es una{" "}
          <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="underline underline-offset-2">
            contraseña de aplicación
          </a>{" "}
          que se genera en Google.
        </p>
      </div>
      {!mail && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          Todavía no hay una cuenta configurada: el sistema no está enviando emails.
        </p>
      )}
      {mail && !mail.claveLegible && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          La clave guardada ya no se puede leer y no se están enviando emails. Volvé a cargarla.
        </p>
      )}
      <CorreoForm
        cuenta={mail?.cuenta ?? ""}
        servidor={mail?.servidor ?? SERVIDOR_DEFECTO}
        puerto={mail?.puerto ?? PUERTO_DEFECTO}
        remitente={mail?.remitente ?? APP_NOMBRE}
        tieneClave={!!mail?.claveLegible}
        version={mail?.version ?? 0}
      />
    </section>
  );
}
