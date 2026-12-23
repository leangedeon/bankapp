import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import { cuentasMonedaPermitidas } from "@/lib/access";
import type { SessionUser } from "@/lib/auth/session";
import { fechasImpacto, verificarCierre } from "@/lib/cierre";
import { completarRecibo, MovimientoError, movimientoConAcceso } from "@/lib/movimientos/service";
import { Prisma } from "@/generated/prisma/client";
import { detectarFormato } from "./bancos";
import { extraerFilas } from "./pdf";
import { parsear, validarSeccion } from "./parser";

export class ExtractoError extends Error {}

export async function whereExtractoAcceso(user: SessionUser): Promise<Prisma.ExtractoWhereInput> {
  const permitidas = await cuentasMonedaPermitidas(user);
  return permitidas ? { cuentaMonedaId: { in: permitidas } } : {};
}

export async function extractoConAcceso(user: SessionUser, id: number) {
  const e = await db.extracto.findFirst({ where: { id, ...(await whereExtractoAcceso(user)) } });
  if (!e) throw new ExtractoError("Extracto inexistente o sin acceso.");
  return e;
}

const soloDigitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/**
 * Importa un PDF: lo lee, detecta el formato y la cuenta, valida saldos y
 * crea un extracto por moneda (queda en revisión). Devuelve los ids creados.
 */
export async function importarExtracto(user: SessionUser, archivo: { nombre: string; datos: Uint8Array }, cuentaBancariaIdElegida?: number) {
  // Hash y copia del original antes de leerlo.
  const original = Buffer.from(archivo.datos);
  const hash = createHash("sha256").update(original).digest("hex");
  let filas;
  try {
    filas = await extraerFilas(archivo.datos);
  } catch {
    throw new ExtractoError("No se pudo leer el PDF. ¿Es un PDF válido descargado del homebanking?");
  }
  const texto = filas.map((f) => f.texto).join("\n");
  if (texto.trim().length < 50) throw new ExtractoError("El PDF no tiene texto (¿es un escaneo?). Solo se admiten PDFs digitales del homebanking.");
  const cfg = detectarFormato(texto);
  if (!cfg) throw new ExtractoError("Formato de extracto no reconocido. Por ahora se admite: Santander (resumen de cuenta).");

  const r = parsear(filas, cfg);
  if (r.secciones.length === 0) throw new ExtractoError("No se encontraron movimientos en el extracto.");

  // Cuenta bancaria: la elegida, o la que coincide por CBU o número de cuenta.
  const permitidas = await cuentasMonedaPermitidas(user);
  const cuentas = await db.cuentaBancaria.findMany({
    where: { activa: true, ...(permitidas ? { monedas: { some: { id: { in: permitidas } } } } : {}) },
    include: { monedas: true, sociedad: true },
  });
  let cuenta = cuentaBancariaIdElegida ? cuentas.find((c) => c.id === cuentaBancariaIdElegida) : undefined;
  if (!cuentaBancariaIdElegida) {
    const numero = soloDigitos(r.cuenta);
    const coincidencias = cuentas.filter(
      (c) => (r.cbu && soloDigitos(c.cbu) === r.cbu) || (numero && soloDigitos(c.numero) === numero),
    );
    if (coincidencias.length === 1) cuenta = coincidencias[0];
  }
  if (!cuenta) {
    throw new ExtractoError(
      cuentaBancariaIdElegida
        ? "No tenés acceso a la cuenta elegida."
        : `No se encontró una cuenta cargada con el número ${r.cuenta ?? "?"} / CBU del extracto. Elegí la cuenta manualmente o cargá el CBU en la cuenta bancaria.`,
    );
  }

  const ids: number[] = [];

  await db.$transaction(async (tx) => {
    for (const s of r.secciones) {
      const cm = cuenta!.monedas.find((m) => m.moneda === s.moneda);
      if (!cm) throw new ExtractoError(`La cuenta ${cuenta!.banco} ${cuenta!.numero} no tiene moneda ${s.moneda} habilitada.`);
      if (permitidas && !permitidas.includes(cm.id)) throw new ExtractoError(`No tenés acceso a la cuenta en ${s.moneda}.`);
      const repetido = await tx.extracto.findUnique({ where: { cuentaMonedaId_archivoHash: { cuentaMonedaId: cm.id, archivoHash: hash } } });
      if (repetido) throw new ExtractoError(`Este PDF ya fue importado (extracto #${repetido.id}).`);

      const v = validarSeccion(s);
      const e = await tx.extracto.create({
        data: {
          cuentaMonedaId: cm.id,
          banco: r.banco,
          formato: r.formato,
          numeroCuenta: r.cuenta,
          cbu: r.cbu,
          desde: r.desde ? new Date(`${r.desde}T00:00:00Z`) : null,
          hasta: r.hasta ? new Date(`${r.hasta}T00:00:00Z`) : null,
          saldoInicial: s.saldoInicial,
          saldoFinal: s.saldoFinal,
          validacionOk: v.ok,
          advertencias: r.advertencias.length ? r.advertencias : undefined,
          archivoNombre: archivo.nombre.slice(0, 200),
          archivoHash: hash,
          archivo: original,
          creadoPorId: user.id,
          lineas: {
            create: s.lineas.map((l) => ({
              orden: l.orden,
              fecha: new Date(`${l.fecha}T00:00:00Z`),
              referencia: l.referencia,
              concepto: l.concepto,
              detalle: l.detalle,
              importe: l.importe.replace(/^\+/, ""),
              saldo: l.saldo,
              pagina: l.pagina,
            })),
          },
        },
      });
      await audit(
        {
          usuarioId: user.id,
          accion: "extracto.importar",
          entidad: "extracto",
          entidadId: e.id,
          detalle: { archivo: archivo.nombre, banco: r.banco, moneda: s.moneda, lineas: s.lineas.length, validacion: v.mensaje },
        },
        tx,
      );
      ids.push(e.id);
    }
  });
  return ids;
}

/** Recalcula la validación de saldos con las líneas actuales (tras una edición). */
export async function revalidar(tx: Prisma.TransactionClient, extractoId: number) {
  const e = await tx.extracto.findUniqueOrThrow({ where: { id: extractoId }, include: { lineas: { orderBy: { orden: "asc" } } } });
  const v = validarSeccion({
    saldoInicial: e.saldoInicial?.toFixed(2) ?? null,
    saldoFinal: e.saldoFinal?.toFixed(2) ?? null,
    lineas: e.lineas.map((l) => ({ importe: l.importe.toFixed(2), saldo: l.saldo?.toFixed(2) ?? null })),
  });
  await tx.extracto.update({ where: { id: extractoId }, data: { validacionOk: v.ok } });
  return v;
}

export async function validacionDe(extractoId: number) {
  return revalidar(db, extractoId);
}

/** Corrige una línea durante la revisión (solo extractos en revisión). */
export async function editarLinea(
  user: SessionUser,
  lineaId: number,
  datos: { fecha: Date; concepto: string; detalle: string | null; importe: string; saldo: string | null },
) {
  const l = await db.extractoLinea.findUnique({ where: { id: lineaId } });
  if (!l) throw new ExtractoError("Línea inexistente.");
  const e = await extractoConAcceso(user, l.extractoId);
  if (e.estado !== "REVISION") throw new ExtractoError("El extracto ya está confirmado.");
  const cambios = diff(l, datos);
  if (!Object.keys(cambios).length) return;
  await db.$transaction(async (tx) => {
    await tx.extractoLinea.update({ where: { id: lineaId }, data: { ...datos, editada: true } });
    await revalidar(tx, e.id);
    await audit({ usuarioId: user.id, accion: "extracto.editar_linea", entidad: "extracto", entidadId: e.id, detalle: { linea: l.orden, ...cambios } }, tx);
  });
}

/**
 * Confirma el extracto. Si se indican las líneas elegidas, el resto queda
 * ignorado (las duplicadas de otro extracto, con esa nota).
 */
export async function confirmarExtracto(user: SessionUser, id: number, forzar: boolean, elegidas?: number[]) {
  const e = await extractoConAcceso(user, id);
  if (e.estado !== "REVISION") throw new ExtractoError("El extracto ya está confirmado.");
  const v = await validacionDe(id);
  if (!v.ok && !forzar) throw new ExtractoError(`Los saldos no cierran: ${v.mensaje}`);
  const lineas = await db.extractoLinea.findMany({ where: { extractoId: id }, select: { id: true } });
  const sel = elegidas ? new Set(elegidas) : null;
  const excluidas = sel ? lineas.filter((l) => !sel.has(l.id)).map((l) => l.id) : [];
  if (sel && excluidas.length === lineas.length) throw new ExtractoError("Elegí al menos una línea para confirmar.");
  const dup = excluidas.length ? await duplicadasDe(id) : new Map<number, number>();
  await db.$transaction(async (tx) => {
    for (const lineaId of excluidas) {
      const otro = dup.get(lineaId);
      await tx.extractoLinea.update({
        where: { id: lineaId },
        data: { ignorada: true, nota: otro ? `Duplicada: ya figura en el extracto #${otro}` : "Excluida al confirmar el extracto" },
      });
    }
    await tx.extracto.update({ where: { id }, data: { estado: "CONFIRMADO", confirmadoPorId: user.id, confirmadoEn: new Date() } });
    await audit(
      { usuarioId: user.id, accion: "extracto.confirmar", entidad: "extracto", entidadId: id, detalle: { validacionOk: v.ok, forzado: !v.ok, lineas: lineas.length, excluidas: excluidas.length } },
      tx,
    );
  });
  return { confirmadas: lineas.length - excluidas.length, excluidas: excluidas.length };
}

const claveLinea = (l: { fecha: Date; importe: Prisma.Decimal; referencia: string | null; concepto: string; detalle: string | null }) =>
  [l.fecha.toISOString().slice(0, 10), l.importe.toFixed(2), l.referencia ?? "", l.concepto.trim().toLowerCase(), (l.detalle ?? "").trim().toLowerCase()].join("|");

/**
 * Líneas de este extracto que ya figuran en otro extracto de la misma cuenta
 * (p.ej. al importar períodos que se superponen). Respeta la multiplicidad:
 * si una línea idéntica aparece 2 veces acá y 1 en otro extracto, solo una
 * es duplicada. Se marca siempre la del extracto más nuevo. Devuelve
 * línea → id del otro extracto.
 */
export async function duplicadasDe(extractoId: number): Promise<Map<number, number>> {
  const e = await db.extracto.findUnique({ where: { id: extractoId }, select: { cuentaMonedaId: true, desde: true, hasta: true } });
  if (!e) return new Map();
  const propias = await db.extractoLinea.findMany({ where: { extractoId }, orderBy: { orden: "asc" } });
  if (propias.length === 0) return new Map();
  const fechas = propias.map((l) => l.fecha.getTime());
  const otras = await db.extractoLinea.findMany({
    where: {
      // Solo extractos importados antes, y líneas que allí no se descartaron.
      extractoId: { lt: extractoId },
      ignorada: false,
      extracto: { cuentaMonedaId: e.cuentaMonedaId },
      fecha: { gte: new Date(Math.min(...fechas)), lte: new Date(Math.max(...fechas)) },
    },
    select: { extractoId: true, fecha: true, importe: true, referencia: true, concepto: true, detalle: true },
  });
  const disponibles = new Map<string, number[]>();
  for (const o of otras) {
    const k = claveLinea(o);
    disponibles.set(k, [...(disponibles.get(k) ?? []), o.extractoId]);
  }
  const res = new Map<number, number>();
  for (const l of propias) {
    const lista = disponibles.get(claveLinea(l));
    if (lista?.length) res.set(l.id, lista.shift()!);
  }
  return res;
}

export async function eliminarExtracto(user: SessionUser, id: number) {
  const e = await extractoConAcceso(user, id);
  const conciliadas = await db.extractoLinea.count({ where: { extractoId: id, movimientoId: { not: null } } });
  if (conciliadas > 0) throw new ExtractoError("Tiene líneas conciliadas: deshacé esas conciliaciones antes de eliminarlo.");
  const primera = await db.extractoLinea.findFirst({ where: { extractoId: id }, orderBy: { fecha: "asc" }, select: { fecha: true } });
  if (primera && e.estado === "CONFIRMADO") await verificarCierre([{ cuentaMonedaId: e.cuentaMonedaId, fechas: [primera.fecha] }]);
  await db.$transaction(async (tx) => {
    await tx.extracto.delete({ where: { id } });
    await audit({ usuarioId: user.id, accion: "extracto.eliminar", entidad: "extracto", entidadId: id, detalle: { archivo: e.archivoNombre } }, tx);
  });
}

// ───────────── Conciliación ─────────────

const DIA = 86_400_000;

type Candidato = { movimientoId: number; puntaje: number; motivo: string[] };

const normalizar = (s: string | null | undefined) =>
  (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

function similitud(a: string, b: string) {
  const A = new Set(normalizar(a));
  const B = new Set(normalizar(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size);
}

export const textoLinea = (l: { concepto: string; detalle: string | null }) => [l.concepto, l.detalle].filter(Boolean).join(" — ");

/**
 * Candidatos del maestro para una línea: misma cuenta, mismo importe con
 * signo, sin conciliar, no rechazados, y fecha de impacto cercana
 * (±7 días; cheques: entre la fecha original y +35 días).
 */
export async function candidatosPara(
  linea: { fecha: Date; importe: Prisma.Decimal; referencia: string | null; concepto: string; detalle: string | null },
  cuentaMonedaId: number,
): Promise<Candidato[]> {
  const positivo = !linea.importe.isNegative();
  const movs = await db.movimiento.findMany({
    where: {
      cuentaMonedaId,
      estadoControl: { not: "RECHAZADO" },
      lineaExtracto: null,
      tipo: positivo ? "INGRESO" : "EGRESO",
      importe: linea.importe.abs(),
      OR: [
        { medioPago: { not: "CHEQUE" }, fecha: { gte: new Date(linea.fecha.getTime() - 7 * DIA), lte: new Date(linea.fecha.getTime() + 7 * DIA) } },
        { medioPago: "CHEQUE", chequeEstado: { not: "RECHAZADO" }, fechaPagoOriginal: { gte: new Date(linea.fecha.getTime() - 35 * DIA), lte: new Date(linea.fecha.getTime() + 1 * DIA) } },
      ],
    },
  });
  return puntuar(linea, movs);
}

type LineaParaPuntuar = { fecha: Date; importe: Prisma.Decimal; referencia: string | null; concepto: string; detalle: string | null };
type MovParaPuntuar = Awaited<ReturnType<typeof db.movimiento.findMany>>[number];

/** Filtra y puntúa candidatos de una línea dentro de un conjunto de movimientos ya cargados. */
export function candidatosEnMemoria(linea: LineaParaPuntuar, pool: MovParaPuntuar[], usados: Set<number>) {
  const positivo = !linea.importe.isNegative();
  const abs = linea.importe.abs();
  const t = linea.fecha.getTime();
  const elegibles = pool.filter((m) => {
    if (usados.has(m.id) || m.estadoControl === "RECHAZADO" || m.chequeEstado === "RECHAZADO") return false;
    if ((m.tipo === "INGRESO") !== positivo || !m.importe.equals(abs)) return false;
    if (m.medioPago === "CHEQUE") {
      const o = (m.fechaPagoOriginal ?? m.fecha).getTime();
      return o >= t - 35 * DIA && o <= t + DIA;
    }
    return Math.abs(m.fecha.getTime() - t) <= 7 * DIA;
  });
  return puntuar(linea, elegibles);
}

function puntuar(linea: LineaParaPuntuar, movs: MovParaPuntuar[]): Candidato[] {
  const txt = textoLinea(linea);
  return movs
    .map((m) => {
      const motivo: string[] = [];
      let puntaje = 50; // importe exacto
      const impacto = (m.medioPago === "CHEQUE" ? m.fechaPagoEfectiva : m.fecha) ?? m.fecha;
      const dias = Math.abs(Math.round((impacto.getTime() - linea.fecha.getTime()) / DIA));
      puntaje += Math.max(0, 20 - dias * 3);
      motivo.push(dias === 0 ? "misma fecha" : `${dias} día(s) de diferencia`);
      if (linea.referencia && (m.numeroCheque === linea.referencia || m.numeroRecibo === linea.referencia || m.numeroOrdenPago === linea.referencia)) {
        puntaje += 30;
        motivo.push("coincide el comprobante");
      }
      if (m.detalleExtracto && normalizar(m.detalleExtracto).join(" ") === normalizar(txt).join(" ")) {
        puntaje += 30;
        motivo.push("mismo texto que en un extracto anterior");
      } else {
        const sim = Math.max(similitud(txt, m.detalle), similitud(txt, m.detalleOriginal));
        if (sim > 0) {
          puntaje += Math.round(sim * 15);
          motivo.push("detalle parecido");
        }
      }
      return { movimientoId: m.id, puntaje, motivo };
    })
    .sort((a, b) => b.puntaje - a.puntaje);
}

/**
 * Vincula una línea del extracto con un movimiento del maestro. El movimiento
 * queda conciliado, guarda el texto del banco y su fecha de impacto se alinea
 * con la del extracto (cheques: se imputan). Todo queda en el historial.
 */
export async function conciliar(user: SessionUser, lineaId: number, movimientoId: number, tx?: Prisma.TransactionClient) {
  const run = async (t: Prisma.TransactionClient) => {
    const l = await t.extractoLinea.findUnique({ where: { id: lineaId }, include: { extracto: true } });
    if (!l) throw new ExtractoError("Línea inexistente.");
    if (l.extracto.estado !== "CONFIRMADO") throw new ExtractoError("Confirmá el extracto antes de conciliar.");
    if (l.movimientoId) throw new ExtractoError("La línea ya está conciliada.");
    if (l.ignorada) throw new ExtractoError("La línea está marcada como ignorada.");

    const m = await t.movimiento.findUnique({ where: { id: movimientoId }, include: { lineaExtracto: true } });
    if (!m || m.cuentaMonedaId !== l.extracto.cuentaMonedaId) throw new ExtractoError("El movimiento no es de la misma cuenta.");
    if (m.lineaExtracto) throw new ExtractoError(`El movimiento #${m.id} ya está conciliado con otra línea.`);
    if (m.estadoControl === "RECHAZADO") throw new ExtractoError("El movimiento está rechazado.");
    if (m.chequeEstado === "RECHAZADO") throw new ExtractoError("El cheque está marcado como rechazado.");
    const signo = m.tipo === "INGRESO" ? m.importe : m.importe.neg();
    if (!signo.equals(l.importe)) throw new ExtractoError("El importe del movimiento no coincide con el de la línea.");

    const datos: Prisma.MovimientoUpdateInput = { estadoConciliacion: "CONCILIADO", detalleExtracto: textoLinea(l) };
    if (m.medioPago === "CHEQUE") {
      datos.chequeEstado = "IMPUTADO";
      datos.fechaPagoEfectiva = l.fecha;
    } else {
      datos.fecha = l.fecha;
    }
    const cambios = diff(m, datos as Record<string, unknown>);
    await verificarCierre([{ cuentaMonedaId: m.cuentaMonedaId, fechas: [l.fecha, ...fechasImpacto(m)] }]);
    await t.movimiento.update({ where: { id: m.id }, data: datos });
    await t.extractoLinea.update({ where: { id: l.id }, data: { movimientoId: m.id, conciliadaPorId: user.id, conciliadaEn: new Date() } });
    await t.movimientoHistorial.create({
      data: { movimientoId: m.id, usuarioId: user.id, accion: "CONCILIACION", cambios, comentario: `Extracto #${l.extractoId}, línea ${l.orden}` },
    });
    await audit({ usuarioId: user.id, accion: "conciliacion.vincular", entidad: "extracto", entidadId: l.extractoId, detalle: { linea: l.orden, movimientoId: m.id } }, t);
  };
  return tx ? run(tx) : db.$transaction(run);
}

/** Deshace una conciliación (no revierte fechas: quedan en el historial). */
export async function desconciliar(user: SessionUser, lineaId: number) {
  const l = await db.extractoLinea.findUnique({ where: { id: lineaId }, include: { movimiento: true } });
  if (!l?.movimientoId || !l.movimiento) throw new ExtractoError("La línea no está conciliada.");
  await extractoConAcceso(user, l.extractoId);
  await verificarCierre([{ cuentaMonedaId: l.movimiento.cuentaMonedaId, fechas: [l.fecha, ...fechasImpacto(l.movimiento)] }]);
  await db.$transaction(async (tx) => {
    await tx.extractoLinea.update({ where: { id: lineaId }, data: { movimientoId: null, conciliadaPorId: null, conciliadaEn: null } });
    await tx.movimiento.update({ where: { id: l.movimientoId! }, data: { estadoConciliacion: "SIN_CONCILIAR" } });
    await tx.movimientoHistorial.create({
      data: { movimientoId: l.movimientoId!, usuarioId: user.id, accion: "DESCONCILIACION", comentario: `Extracto #${l.extractoId}, línea ${l.orden}` },
    });
    await audit({ usuarioId: user.id, accion: "conciliacion.deshacer", entidad: "extracto", entidadId: l.extractoId, detalle: { linea: l.orden, movimientoId: l.movimientoId } }, tx);
  });
}

/**
 * Conciliación automática: vincula cada línea pendiente con su candidato
 * solo si es inequívoco (único, o claramente mejor que el segundo y que
 * no es el mejor candidato de otra línea).
 */
export async function conciliarAutomatico(user: SessionUser, extractoId: number, soloLineas?: number[]) {
  const e = await extractoConAcceso(user, extractoId);
  if (e.estado !== "CONFIRMADO") throw new ExtractoError("Confirmá el extracto antes de conciliar.");
  const lineas = await db.extractoLinea.findMany({
    where: { extractoId, movimientoId: null, ignorada: false, ...(soloLineas ? { id: { in: soloLineas } } : {}) },
    orderBy: { orden: "asc" },
  });

  const propuestas: { lineaId: number; movimientoId: number }[] = [];
  const usados = new Map<number, number>(); // movimiento → veces propuesto
  for (const l of lineas) {
    const c = await candidatosPara(l, e.cuentaMonedaId);
    if (!c.length) continue;
    const claro = c.length === 1 || c[0].puntaje - c[1].puntaje >= 15;
    if (!claro) continue;
    propuestas.push({ lineaId: l.id, movimientoId: c[0].movimientoId });
    usados.set(c[0].movimientoId, (usados.get(c[0].movimientoId) ?? 0) + 1);
  }
  // Si dos líneas quieren el mismo movimiento, decide una persona.
  const claras = propuestas.filter((p) => usados.get(p.movimientoId) === 1);
  // El cierre se verifica por todas juntas, antes de vincular la primera.
  const movs = await db.movimiento.findMany({ where: { id: { in: claras.map((p) => p.movimientoId) } } });
  await verificarCierre(
    claras.map((p) => ({
      cuentaMonedaId: e.cuentaMonedaId,
      fechas: [lineas.find((l) => l.id === p.lineaId)!.fecha, ...fechasImpacto(movs.find((m) => m.id === p.movimientoId)!)],
    })),
  );
  let vinculadas = 0;
  for (const p of claras) {
    try {
      await conciliar(user, p.lineaId, p.movimientoId);
      vinculadas++;
    } catch (err) {
      if (!(err instanceof ExtractoError)) throw err;
    }
  }
  return { vinculadas, revisadas: lineas.length };
}

/** Ignora (con motivo opcional) o reactiva una línea. */
export async function ignorarLinea(user: SessionUser, lineaId: number, ignorada: boolean, nota: string | null = null) {
  const l = await db.extractoLinea.findUnique({ where: { id: lineaId } });
  if (!l) throw new ExtractoError("Línea inexistente.");
  const e = await extractoConAcceso(user, l.extractoId);
  if (l.movimientoId) throw new ExtractoError("La línea está conciliada.");
  if (l.eliminada) throw new ExtractoError("La línea fue eliminada.");
  await verificarCierre([{ cuentaMonedaId: e.cuentaMonedaId, fechas: [l.fecha] }]);
  if (!ignorada) nota = null;
  await db.$transaction(async (tx) => {
    await tx.extractoLinea.update({ where: { id: lineaId }, data: { ignorada, nota } });
    await audit(
      { usuarioId: user.id, accion: ignorada ? "conciliacion.ignorar" : "conciliacion.dejar_de_ignorar", entidad: "extracto", entidadId: l.extractoId, detalle: { linea: l.orden, nota } },
      tx,
    );
  });
}

/** Ignora (con motivo opcional) o reactiva varias líneas a la vez. */
export async function ignorarLineas(user: SessionUser, extractoId: number, lineaIds: number[], ignorada: boolean, nota: string | null = null) {
  const e = await extractoConAcceso(user, extractoId);
  const lineas = await db.extractoLinea.findMany({ where: { extractoId, id: { in: lineaIds }, movimientoId: null, eliminada: false } });
  if (lineas.length === 0) throw new ExtractoError(`Ninguna de las líneas elegidas se puede ${ignorada ? "ignorar" : "reactivar"}.`);
  await verificarCierre(lineas.map((l) => ({ cuentaMonedaId: e.cuentaMonedaId, fechas: [l.fecha] })));
  if (!ignorada) nota = null;
  await db.$transaction(async (tx) => {
    await tx.extractoLinea.updateMany({ where: { id: { in: lineas.map((l) => l.id) } }, data: { ignorada, nota } });
    await audit(
      { usuarioId: user.id, accion: ignorada ? "conciliacion.ignorar" : "conciliacion.dejar_de_ignorar", entidad: "extracto", entidadId: extractoId, detalle: { lineas: lineas.map((l) => l.orden), nota } },
      tx,
    );
  });
  return lineas.length;
}

/**
 * Elimina líneas ignoradas: dejan de mostrarse y de contarse. Se conservan
 * marcadas como eliminadas para que la cadena de saldos del extracto siga
 * validando, y queda en la auditoría.
 */
export async function eliminarLineas(user: SessionUser, extractoId: number, lineaIds: number[]) {
  const e = await extractoConAcceso(user, extractoId);
  const lineas = await db.extractoLinea.findMany({ where: { extractoId, id: { in: lineaIds }, ignorada: true, movimientoId: null, eliminada: false } });
  if (lineas.length === 0) throw new ExtractoError("Solo se pueden eliminar líneas ignoradas.");
  await verificarCierre(lineas.map((l) => ({ cuentaMonedaId: e.cuentaMonedaId, fechas: [l.fecha] })));
  await db.$transaction(async (tx) => {
    await tx.extractoLinea.updateMany({ where: { id: { in: lineas.map((l) => l.id) } }, data: { eliminada: true } });
    await audit(
      {
        usuarioId: user.id,
        accion: "conciliacion.eliminar_lineas",
        entidad: "extracto",
        entidadId: extractoId,
        detalle: { lineas: lineas.map((l) => ({ orden: l.orden, fecha: l.fecha.toISOString().slice(0, 10), concepto: l.concepto, importe: l.importe.toFixed(2), nota: l.nota })) },
      },
      tx,
    );
  });
  return lineas.length;
}

/** Medio de pago sugerido según el concepto del banco. */
export function medioSugerido(concepto: string): "TRANSFERENCIA" | "DEBITO_AUTOMATICO" | "GASTO_BANCARIO" | "EFECTIVO" {
  const c = concepto.toLowerCase();
  if (/impuesto|comisi[oó]n|iva|percep|retenc|inter[eé]s|mantenimiento|sellado|cargo|bonificaci/.test(c)) return "GASTO_BANCARIO";
  if (/d[eé]b(ito)?\.? autom|pago (de )?tarjeta|debin|compra con tarjeta/.test(c)) return "DEBITO_AUTOMATICO";
  if (/efectivo|dep[oó]sito|extracci[oó]n/.test(c)) return "EFECTIVO";
  return "TRANSFERENCIA";
}

/**
 * Crea un movimiento a partir de una línea del extracto que no está en el
 * maestro (p.ej. comisiones, impuestos) y lo deja conciliado. El movimiento
 * queda pendiente de control como cualquier otro.
 */
export async function crearDesdeLinea(
  user: SessionUser,
  lineaId: number,
  datos: { cuentaContableId: number; medioPago: string; clienteId?: string; numeroRecibo?: string; numeroOrdenPago?: string; observaciones?: string },
) {
  const { movimientoSchema } = await import("@/lib/movimientos/schema");
  const { insertarMovimiento, validarReferencias } = await import("@/lib/movimientos/service");
  const l = await db.extractoLinea.findUnique({ where: { id: lineaId }, include: { extracto: true } });
  if (!l) throw new ExtractoError("Línea inexistente.");
  await extractoConAcceso(user, l.extractoId);
  if (l.movimientoId) throw new ExtractoError("La línea ya está conciliada.");

  const parsed = movimientoSchema.safeParse({
    tipo: l.importe.isNegative() ? "EGRESO" : "INGRESO",
    cuentaMonedaId: l.extracto.cuentaMonedaId,
    cuentaContableId: datos.cuentaContableId,
    fecha: l.fecha.toISOString().slice(0, 10),
    importe: l.importe.abs().toFixed(2),
    detalle: textoLinea(l).slice(0, 300),
    medioPago: datos.medioPago,
    clienteId: datos.clienteId,
    numeroRecibo: datos.numeroRecibo,
    numeroOrdenPago: datos.numeroOrdenPago,
    observaciones: datos.observaciones,
  });
  if (!parsed.success) throw new ExtractoError(parsed.error.issues[0].message);
  if (parsed.data.medioPago === "CHEQUE") throw new ExtractoError("Los cheques se cargan desde Movimientos.");
  try {
    await validarReferencias(user, parsed.data);
  } catch (e) {
    if (e instanceof MovimientoError) throw new ExtractoError(e.message);
    throw e;
  }
  return db.$transaction(async (tx) => {
    const mov = await insertarMovimiento(tx, user, parsed.data, `Creado desde el extracto #${l.extractoId}, línea ${l.orden}`);
    await conciliar(user, l.id, mov.id, tx);
    return mov;
  });
}

/**
 * Resuelve una línea pendiente como el pago de una cuota: paga la cuota con la
 * fecha e importe del banco (crea su movimiento, pendiente de control) y lo
 * concilia con la línea, todo en una transacción.
 */
export async function pagarCuotaDesdeLinea(
  user: SessionUser,
  lineaId: number,
  cuotaId: number,
  comprobante: { clienteId?: string; numeroRecibo?: string; numeroOrdenPago?: string },
) {
  const { pagarCuota, CompromisoError } = await import("@/lib/compromisos/service");
  const l = await db.extractoLinea.findUnique({ where: { id: lineaId }, include: { extracto: true } });
  if (!l) throw new ExtractoError("Línea inexistente.");
  await extractoConAcceso(user, l.extractoId);
  if (l.movimientoId) throw new ExtractoError("La línea ya está conciliada.");
  if (l.ignorada) throw new ExtractoError("La línea está marcada como ignorada.");
  const cuota = await db.cuota.findUnique({ where: { id: cuotaId }, include: { compromiso: true } });
  if (!cuota || cuota.compromiso.cuentaMonedaId !== l.extracto.cuentaMonedaId) throw new ExtractoError("La cuota no es de la cuenta del extracto.");
  if ((cuota.compromiso.tipoMovimiento === "INGRESO") === l.importe.isNegative()) throw new ExtractoError("La cuota y la línea van en sentido contrario.");
  try {
    return await pagarCuota(user, cuotaId, { fecha: l.fecha, importe: l.importe.abs().toFixed(2), ...comprobante }, (tx, movimientoId) =>
      conciliar(user, l.id, movimientoId, tx),
    );
  } catch (e) {
    if (e instanceof CompromisoError) throw new ExtractoError(e.message);
    throw e;
  }
}

/** Movimientos del maestro en el período del extracto que no figuran en ningún extracto. */
export async function faltantesEnExtracto(extracto: { cuentaMonedaId: number; desde: Date | null; hasta: Date | null }) {
  if (!extracto.desde || !extracto.hasta) return [];
  const rango = { gte: extracto.desde, lte: extracto.hasta };
  return db.movimiento.findMany({
    where: {
      cuentaMonedaId: extracto.cuentaMonedaId,
      estadoControl: { not: "RECHAZADO" },
      lineaExtracto: null,
      OR: [{ medioPago: { not: "CHEQUE" }, fecha: rango }, { medioPago: "CHEQUE", chequeEstado: { not: "RECHAZADO" }, fechaPagoEfectiva: rango }],
    },
    orderBy: [{ fecha: "asc" }, { id: "asc" }],
  });
}

/** Concilia y, si se indicó, completa en el mismo paso el recibo que le faltaba al ingreso. */
export async function conciliarConRecibo(user: SessionUser, lineaId: number, movimientoId: number, numeroRecibo: string | null) {
  await db.$transaction(async (tx) => {
    if (numeroRecibo) await completarRecibo(user, movimientoId, numeroRecibo, tx);
    await conciliar(user, lineaId, movimientoId, tx);
  });
}

/** Líneas pendientes elegidas para operar en lote: verifica el cierre por todas antes de tocar la primera. */
export async function verificarCierreLineas(user: SessionUser, extractoId: number, lineaIds: number[]) {
  const e = await extractoConAcceso(user, extractoId);
  const lineas = await db.extractoLinea.findMany({ where: { extractoId, id: { in: lineaIds }, movimientoId: null }, select: { fecha: true } });
  await verificarCierre(lineas.map((l) => ({ cuentaMonedaId: e.cuentaMonedaId, fechas: [l.fecha] })));
}

/** Valida que el movimiento sea accesible y de la cuenta del extracto (para vincular a mano). */
export async function verificarMovimiento(user: SessionUser, movimientoId: number) {
  try {
    return await movimientoConAcceso(user, movimientoId);
  } catch (e) {
    if (e instanceof MovimientoError) throw new ExtractoError(e.message);
    throw e;
  }
}
