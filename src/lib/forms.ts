import type { z } from "zod";

/** Estado estándar que devuelven las server actions usadas con useActionState. */
export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialFormState: FormState = {};

export function zodErrors(error: z.ZodError): FormState {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return { error: "Revisá los datos ingresados.", fieldErrors };
}

/** FormData → objeto plano (los checkboxes sin marcar no vienen). */
export function formToObject(fd: FormData) {
  const obj: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of fd.entries()) if (!k.startsWith("$ACTION")) obj[k] = v;
  return obj;
}
