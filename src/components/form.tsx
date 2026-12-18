"use client";

import { createContext, use, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { FechaInput } from "@/components/fecha-input";
import { Selector } from "@/components/selector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/forms";

const PendingContext = createContext(false);

/**
 * Formulario para server actions que NO se vacía al enviar (React 19 resetea
 * los `<form action>` tras cada envío, y ante un error de validación el
 * usuario perdería lo cargado).
 *
 * Mantiene `action` para que, si se envía antes de hidratar, igual vaya por
 * POST a la server action (nunca como GET con los datos en la URL). Ya
 * hidratado, `onSubmit` cancela el envío nativo y lo despacha sin reset.
 */
export function ActionForm({
  action,
  children,
  ...props
}: Omit<React.ComponentProps<"form">, "action" | "onSubmit" | "method"> & { action: (fd: FormData) => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <PendingContext value={pending}>
      <form
        {...props}
        action={action}
        onSubmit={(e) => {
          e.preventDefault();
          // Incluye el botón que disparó el envío (name/value), p.ej. "guardar y cargar otro".
          const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => action(fd));
        }}
      >
        {children}
      </form>
    </PendingContext>
  );
}

export function SubmitButton({
  children,
  pendingText = "Guardando…",
  className,
  variant,
  name,
  value,
  disabled,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  pendingText?: string;
  className?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const pending = status.pending || use(PendingContext);
  return (
    <Button type="submit" disabled={pending || disabled} className={className} variant={variant} name={name} value={value}>
      {pending ? pendingText : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {state.error}
      </p>
    );
  if (state.message)
    return (
      <p role="status" className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
        {state.message}
      </p>
    );
  return null;
}

export function FieldError({ state, name }: { state: FormState; name: string }) {
  const errs = state.fieldErrors?.[name];
  if (!errs?.length) return null;
  return <p className="text-xs text-destructive">{errs[0]}</p>;
}

/** Label + input + error, para los casos simples. */
export function Field({
  label,
  name,
  state,
  className,
  hint,
  ...props
}: React.ComponentProps<"input"> & { label: string; name: string; state: FormState; hint?: string }) {
  const invalid = !!state.fieldErrors?.[name]?.length;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={name}>{label}</Label>
      {props.type === "password" ? (
        <PasswordInput id={name} name={name} aria-invalid={invalid || undefined} {...props} />
      ) : (
        <Input id={name} name={name} aria-invalid={invalid || undefined} {...props} />
      )}
      {hint && !invalid && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError state={state} name={name} />
    </div>
  );
}

/** Label + campo de fecha con calendario + error. */
export function FechaField({
  label,
  name,
  state,
  hint,
  ...props
}: React.ComponentProps<typeof FechaInput> & { label: React.ReactNode; state: FormState; hint?: string }) {
  const invalid = !!state.fieldErrors?.[name]?.length;
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <FechaInput id={name} name={name} aria-invalid={invalid || undefined} {...props} />
      {hint && !invalid && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError state={state} name={name} />
    </div>
  );
}

/** Input de contraseña con botón para mostrar/ocultar. */
export function PasswordInput({ className, ...props }: React.ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-9", className)} />
      <button
        type="button"
        tabIndex={-1} // el Tab pasa de la contraseña directo al botón de enviar
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
      >
        <Tooltip texto={visible ? "Ocultar contraseña" : "Mostrar contraseña"} tactil={false} className="flex size-full items-center justify-center">
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </Tooltip>
      </button>
    </div>
  );
}

/** Label + lista desplegable + error. */
export function SelectField({
  label,
  name,
  state,
  className,
  ...props
}: React.ComponentProps<typeof Selector> & { label: string; name: string; state: FormState }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={name}>{label}</Label>
      <Selector id={name} name={name} {...props} />
      <FieldError state={state} name={name} />
    </div>
  );
}

/** Checkbox nativo (envía "on" cuando está marcado). */
export function CheckField({
  label,
  name,
  className,
  ...props
}: React.ComponentProps<"input"> & { label: string; name: string }) {
  return (
    <label className={cn("flex items-center gap-2 text-sm", className)}>
      <input type="checkbox" name={name} className="size-4 accent-primary" {...props} />
      {label}
    </label>
  );
}
