"use client";

import { useEffect } from "react";

/*
 * Validación de formularios con mensajes propios.
 *
 * Reemplaza los globos del navegador ("Please fill out this field", etc.) en
 * toda la app: escucha el evento `invalid` de cualquier campo, evita el
 * mensaje nativo y muestra uno propio en español debajo del campo, marcándolo
 * en rojo. Se limpia apenas se corrige el campo. Funciona con cualquier
 * formulario (también los que se agreguen después) sin tocar cada uno.
 *
 * El mensaje vive en un único elemento flotante fuera del árbol de React,
 * para no interferir con el renderizado.
 */

type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Quién recibe el foco: el propio campo o, en el <Selector>, su botón visible. */
const destinoFoco = (el: Campo): HTMLElement =>
  el.hasAttribute("data-foco-delegado") ? (el.parentElement?.querySelector("button") ?? el) : el;

const fmtFecha = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const fmtNumero = (v: string) => (Number.isFinite(Number(v)) ? Number(v).toLocaleString("es-AR") : v);

function mensajePara(el: Campo): string {
  const v = el.validity;
  const tipo = el instanceof HTMLInputElement ? el.type : el instanceof HTMLSelectElement ? "select" : "textarea";
  // Un mensaje explícito del campo (data-mensaje) tiene prioridad.
  const propio = el.getAttribute("data-mensaje");

  if (v.valueMissing) {
    if (propio) return propio;
    if (tipo === "select") return "Elegí una opción.";
    if (tipo === "checkbox") return "Marcá esta casilla para continuar.";
    if (tipo === "radio") return "Elegí una de las opciones.";
    if (tipo === "file") return "Elegí un archivo.";
    if (tipo === "date") return "Ingresá una fecha.";
    if (tipo === "email") return "Ingresá un email.";
    if (tipo === "password") return "Ingresá la contraseña.";
    return "Completá este campo.";
  }
  if (v.badInput) return tipo === "date" ? "La fecha no es válida." : tipo === "number" ? "Ingresá un número válido." : "El valor no es válido.";
  if (v.typeMismatch) {
    if (tipo === "email") return "Ingresá un email válido (por ejemplo, nombre@empresa.com).";
    if (tipo === "url") return "Ingresá una dirección web válida.";
    return "El formato no es válido.";
  }
  if (el instanceof HTMLInputElement) {
    if (v.rangeUnderflow)
      return tipo === "date" ? `La fecha no puede ser anterior al ${fmtFecha(el.min)}.` : `El valor mínimo es ${fmtNumero(el.min)}.`;
    if (v.rangeOverflow)
      return tipo === "date" ? `La fecha no puede ser posterior al ${fmtFecha(el.max)}.` : `El valor máximo es ${fmtNumero(el.max)}.`;
    if (v.stepMismatch) return el.step && Number(el.step) === 1 ? "Ingresá un número entero." : "El valor no es válido para este campo.";
  }
  if (v.tooShort && "minLength" in el) return `Ingresá al menos ${el.minLength} caracteres (tenés ${el.value.length}).`;
  if (v.tooLong && "maxLength" in el) return `Ingresá como máximo ${el.maxLength} caracteres.`;
  if (v.patternMismatch) return propio ?? (el.title || "El formato no es válido.");
  if (v.customError) return el.validationMessage;
  return propio ?? "Revisá este campo.";
}

export function ValidacionFormularios() {
  useEffect(() => {
    const globo = document.createElement("div");
    globo.setAttribute("role", "alert");
    globo.className =
      "pointer-events-none fixed z-[100] hidden max-w-xs rounded-md bg-destructive px-2.5 py-1.5 text-xs font-medium text-white shadow-lg";
    document.body.appendChild(globo);

    let actual: Campo | null = null;
    let primeroDelEnvio = true;

    const ubicar = () => {
      if (!actual || !actual.isConnected) return ocultar();
      const r = actual.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) {
        globo.classList.add("hidden");
        return;
      }
      globo.classList.remove("hidden");
      globo.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - globo.offsetWidth - 8))}px`;
      globo.style.top = `${r.bottom + 6}px`;
    };

    const ocultar = () => {
      globo.classList.add("hidden");
      actual = null;
    };

    const limpiar = (el: Campo) => {
      el.removeAttribute("data-invalido");
      el.removeAttribute("aria-errormessage");
      if (actual === el) ocultar();
    };

    const onInvalid = (e: Event) => {
      const el = e.target as Campo;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) return;
      e.preventDefault(); // sin el globo del navegador
      el.setAttribute("data-invalido", "");
      // Solo el primer campo inválido de cada envío muestra el mensaje y recibe el foco (como el navegador).
      if (!primeroDelEnvio) return;
      primeroDelEnvio = false;
      // El navegador dispara un `invalid` por campo, seguidos: se rearma al terminar esa tanda.
      setTimeout(() => (primeroDelEnvio = true), 0);
      actual = el;
      globo.textContent = mensajePara(el);
      el.setAttribute("aria-errormessage", "validacion-global");
      globo.id = "validacion-global";
      const destino = destinoFoco(el);
      if (document.activeElement !== destino) destino.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      requestAnimationFrame(ubicar);
    };

    const onCambio = (e: Event) => {
      const el = e.target as Campo;
      if (!el?.hasAttribute?.("data-invalido")) return;
      if (el.validity.valid) limpiar(el);
      else if (actual === el) {
        globo.textContent = mensajePara(el);
        requestAnimationFrame(ubicar);
      }
    };

    const onFocusOut = (e: FocusEvent) => {
      if (actual && e.target === destinoFoco(actual)) ocultar(); // el campo sigue marcado en rojo; el mensaje vuelve al reintentar
    };

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onCambio, true);
    document.addEventListener("change", onCambio, true);
    document.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("scroll", ubicar, true);
    window.addEventListener("resize", ubicar);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onCambio, true);
      document.removeEventListener("change", onCambio, true);
      document.removeEventListener("focusout", onFocusOut, true);
      window.removeEventListener("scroll", ubicar, true);
      window.removeEventListener("resize", ubicar);
      globo.remove();
    };
  }, []);

  return null;
}
