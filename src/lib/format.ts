// Formato para mostrar. Las fechas de negocio (@db.Date) se guardan a las
// 00:00 UTC, por eso se formatean en UTC; las marcas de tiempo, en hora local
// de Argentina.

const TZ = "America/Argentina/Buenos_Aires";

export function fmtFecha(d: Date | null | undefined) {
  if (!d) return "—";
  return d.toLocaleDateString("es-AR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtFechaHora(d: Date | null | undefined) {
  if (!d) return "—";
  return d.toLocaleString("es-AR", { timeZone: TZ, dateStyle: "short", timeStyle: "medium" });
}

/** Fecha de negocio → valor para <input type="date">. */
export function toInputDate(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : "";
}

export function fmtImporte(v: { toString(): string } | number | string, moneda?: "ARS" | "USD") {
  const n = Number(v.toString());
  const s = Math.abs(n).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signo = n < 0 ? "−" : "";
  return moneda ? `${signo}${moneda === "USD" ? "US$" : "$"} ${s}` : `${signo}${s}`;
}

/** Decimal → texto editable en formato argentino (1234,56). */
export function toInputImporte(v: { toString(): string } | null | undefined) {
  if (v == null) return "";
  return Number(v.toString()).toFixed(2).replace(".", ",");
}
