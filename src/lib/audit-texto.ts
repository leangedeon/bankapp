// Descripción legible de los registros de auditoría. El JSON completo se
// sigue guardando en `audit_log.detalle`; acá solo se arma el texto a mostrar.
import { CAMPO_LABEL } from "@/lib/movimientos/labels";

/** Descripción corta de cada acción registrada. */
export const ACCION_LABEL: Record<string, string> = {
  login: "Ingresó al sistema",
  "login.fallido": "Intento de ingreso fallido",
  logout: "Cerró sesión",
  "password.cambiada": "Cambió su contraseña",
  "password.reset_solicitado": "Pidió restablecer la contraseña",
  "password.restablecida": "Restableció la contraseña",
  "seed.admin_creado": "Se creó el administrador inicial",
  "usuario.crear": "Se creó un usuario",
  "usuario.editar": "Se editó un usuario",
  "usuario.reset_enviado": "Se envió un mail para restablecer la contraseña",
  "usuario.sesiones_cerradas": "Se cerraron las sesiones de un usuario",
  "sociedad.crear": "Se creó una sociedad",
  "sociedad.editar": "Se editó una sociedad",
  "cuenta.crear": "Se creó una cuenta bancaria",
  "cuenta.editar": "Se editó una cuenta bancaria",
  "cuenta_moneda.crear": "Se agregó una moneda a una cuenta",
  "cuenta_moneda.editar": "Se editó una subcuenta en moneda",
  "cuenta_moneda.desactivar": "Se desactivó una subcuenta en moneda",
  "cuenta_contable.crear": "Se creó una cuenta contable",
  "cuenta_contable.editar": "Se editó una cuenta contable",
  "movimiento.crear": "Se cargó un movimiento",
  "movimiento.editar": "Se editó un movimiento",
  "movimiento.aprobar": "Se aprobó un movimiento",
  "movimiento.rechazar": "Se rechazó un movimiento",
  "movimiento.reenviar": "Se reenvió un movimiento a control",
  "cheque.imputar": "Se imputó un cheque",
  "cheque.reprogramar": "Se reprogramó un cheque",
  "cheque.volver_a_cartera": "Un cheque volvió a cartera",
  "cheque.rechazar": "Se marcó un cheque como rechazado",
  "compromiso.crear": "Se creó un préstamo / leasing",
  "compromiso.editar": "Se editó un préstamo / leasing",
  "compromiso.cancelar": "Se canceló un préstamo / leasing",
  "cuota.editar": "Se editó una cuota",
  "cuota.actualizar_importe": "Se actualizó el importe de las cuotas",
  "cuota.pagar": "Se pagó una cuota",
  "cuota.revertir_pago": "Se revirtió el pago de una cuota",
  "cuota.vincular": "Se vinculó una cuota a un movimiento existente",
  "cuota.desvincular": "Se desvinculó una cuota de su movimiento",
  "extracto.importar": "Se importó un extracto bancario",
  "extracto.editar_linea": "Se corrigió una línea de un extracto",
  "extracto.confirmar": "Se confirmó un extracto",
  "extracto.eliminar": "Se eliminó un extracto",
  "extracto.descargar": "Se descargó el PDF de un extracto",
  "conciliacion.vincular": "Se concilió una línea del extracto",
  "conciliacion.deshacer": "Se deshizo una conciliación",
  "conciliacion.ignorar": "Se ignoró una línea del extracto",
  "conciliacion.dejar_de_ignorar": "Se reactivó una línea del extracto",
  "conciliacion.eliminar_lineas": "Se eliminaron líneas ignoradas de un extracto",
  "cliente.crear": "Se creó un cliente",
  "cierre.fijar": "Se fijó la fecha de cierre de una cuenta",
  "cierre.quitar": "Se quitó la fecha de cierre de una cuenta",
  "cierre.modificar_periodo": "⚠ Se modificó un período ya cerrado",
  "seguimiento.editar": "Se actualizó el seguimiento de un cheque rechazado",
  "seguimiento.nota": "Se agregó una nota a un cheque rechazado",
  "seguimiento.cerrar": "Se cerró el seguimiento de un cheque rechazado",
  "seguimiento.reabrir": "Se reabrió el seguimiento de un cheque rechazado",
  "configuracion.editar": "Se modificó la configuración",
  "backup.solicitar": "Se pidió un backup manual",
  "backup.descargar": "Se descargó un backup",
  "backup.restaurar_solicitado": "Se pidió restaurar un backup como base productiva",
  "backup.restaurar_resultado": "Resultado de la restauración de un backup",
};

const ENTIDAD_LABEL: Record<string, string> = {
  movimiento: "Movimiento",
  usuario: "Usuario",
  sociedad: "Sociedad",
  cuenta_bancaria: "Cuenta bancaria",
  cuenta_moneda: "Subcuenta",
  cuenta_contable: "Cuenta contable",
  compromiso: "Préstamo / leasing",
  extracto: "Extracto",
  cliente: "Cliente",
  cheque_rechazado: "Cheque rechazado",
};

const CAMPOS_EXTRA: Record<string, string> = {
  nombre: "nombre",
  email: "email",
  rol: "rol",
  activo: "activo",
  activa: "activa",
  accesos: "accesos",
  veTablero: "acceso al tablero",
  cuit: "CUIT",
  banco: "banco",
  numero: "número",
  cbu: "CBU",
  alias: "alias",
  codigo: "código",
  descripcion: "descripción",
  saldoInicial: "saldo inicial",
  fechaSaldoInicial: "fecha del saldo inicial",
  concepto: "concepto",
  saldo: "saldo",
  cuentaGmail: "cuenta de Gmail",
  claveGmail: "clave de Gmail",
  servidorSmtp: "servidor SMTP",
  puertoSmtp: "puerto SMTP",
  remitente: "remitente",
  entregadoA: "a quién se entregó",
  fechaEntrega: "fecha de entrega",
  notaDebitoNumero: "N° de nota de débito interna",
  notaDebitoFecha: "fecha de nota de débito interna",
  fechaPagoProveedor: "fecha de pago al proveedor",
  fechaCobro: "fecha de cobro",
  fechaDevolucion: "fecha de devolución física / endoso",
};

export function entidadTexto(entidad: string | null, id: string | null) {
  if (!entidad) return null;
  return `${ENTIDAD_LABEL[entidad] ?? entidad}${id ? ` #${id}` : ""}`;
}

/** Link a la pantalla de la entidad, cuando existe una. */
export function entidadHref(entidad: string | null, id: string | null) {
  if (!entidad || !id) return null;
  const rutas: Record<string, string> = {
    movimiento: `/movimientos/${id}`,
    usuario: `/usuarios/${id}`,
    sociedad: `/sociedades/${id}`,
    compromiso: `/compromisos/${id}`,
    extracto: `/conciliacion/${id}`,
    cheque_rechazado: `/seguimiento-rechazados/${id}`,
  };
  return rutas[entidad] ?? null;
}

const esCambio = (v: unknown): v is { antes: unknown; despues: unknown } =>
  typeof v === "object" && v !== null && "antes" in v && "despues" in v;

const fechaCorta = (iso: string | null) => (iso ?? "").split("-").reverse().join("/");

const nombreCampo = (k: string) => (CAMPO_LABEL[k] ?? CAMPOS_EXTRA[k] ?? k).toLowerCase();

const unir = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/** Texto legible del registro: la acción y, si corresponde, qué cambió o el dato clave. */
export function describirAuditoria(accion: string, detalle: unknown): { titulo: string; extra: string | null } {
  const titulo = ACCION_LABEL[accion] ?? accion;
  const d = (typeof detalle === "object" && detalle !== null ? detalle : {}) as Record<string, unknown>;
  const s = (k: string) => (d[k] == null ? null : String(d[k]));

  // Ediciones: "Cambió fecha y detalle".
  const cambiados = Object.entries(d)
    .filter(([, v]) => esCambio(v))
    .map(([k]) => nombreCampo(k));

  let extra: string | null = null;
  switch (accion) {
    case "login.fallido":
      extra = [s("email"), s("motivo") === "password" ? "contraseña incorrecta" : s("motivo")].filter(Boolean).join(" · ");
      break;
    case "movimiento.crear":
      extra = s("detalle");
      break;
    case "cheque.reprogramar":
      extra = [cambiados.length ? `Cambió ${unir(cambiados)}` : null, s("motivo") && `Motivo: ${s("motivo")}`].filter(Boolean).join(" · ") || null;
      break;
    case "movimiento.rechazar":
    case "compromiso.cancelar":
    case "cheque.rechazar":
      extra = s("motivo") ?? (esCambio(d.chequeMotivo) ? String(d.chequeMotivo.despues) : null);
      if (extra) extra = `Motivo: ${extra}`;
      break;
    case "cierre.fijar":
      extra = [d.hasta && `Cerrada hasta el ${fechaCorta(s("hasta"))}`, d.antes && `antes, hasta el ${fechaCorta(s("antes"))}`].filter(Boolean).join(" · ");
      break;
    case "cierre.quitar":
      extra = d.antes ? `Estaba cerrada hasta el ${fechaCorta(s("antes"))}` : null;
      break;
    case "cierre.modificar_periodo":
      extra = `Cerrado hasta el ${fechaCorta(s("fechaCierre"))}${Array.isArray(d.fechas) ? ` · Fechas afectadas: ${(d.fechas as string[]).map(fechaCorta).join(", ")}` : ""}`;
      break;
    case "seguimiento.nota":
      extra = s("nota");
      break;
    case "cliente.crear":
    case "usuario.crear":
    case "sociedad.crear":
      extra = s("nombre");
      break;
    case "cuenta.crear":
      extra = [s("banco"), s("numero")].filter(Boolean).join(" ");
      break;
    case "cuenta_contable.crear":
      extra = [s("codigo"), s("descripcion")].filter(Boolean).join(" · ");
      break;
    case "cuenta_moneda.crear":
      extra = s("moneda");
      break;
    case "compromiso.crear":
      extra = s("descripcion");
      break;
    case "cuota.pagar":
    case "cuota.revertir_pago":
    case "cuota.vincular":
    case "cuota.desvincular":
      extra = [d.cuota != null && `Cuota ${s("cuota")}`, d.movimientoId != null && `movimiento #${s("movimientoId")}`].filter(Boolean).join(" · ");
      break;
    case "cuota.actualizar_importe":
      extra = d.desde != null ? `Desde la cuota ${s("desde")}` : null;
      break;
    case "extracto.importar":
      extra = [s("banco"), s("moneda"), d.lineas != null && `${s("lineas")} líneas`, s("archivo")].filter(Boolean).join(" · ");
      break;
    case "extracto.confirmar":
      extra = d.excluidas ? `${s("excluidas")} línea(s) excluidas` : d.forzado ? "Confirmado aunque los saldos no cerraban" : null;
      break;
    case "backup.descargar":
    case "backup.restaurar_solicitado":
      extra = s("archivo");
      break;
    case "backup.restaurar_resultado":
      extra = [d.ok ? "Restaurado" : "Falló", s("archivo"), d.seguridad && `copia previa: ${s("seguridad")}`, s("mensaje")].filter(Boolean).join(" · ");
      break;
    case "extracto.eliminar":
      extra = s("archivo");
      break;
    case "conciliacion.vincular":
      extra = [d.linea != null && `Línea ${s("linea")}`, d.movimientoId != null && `movimiento #${s("movimientoId")}`].filter(Boolean).join(" con ");
      break;
    case "conciliacion.eliminar_lineas":
      extra = Array.isArray(d.lineas) ? `Líneas ${(d.lineas as { orden: number }[]).map((l) => l.orden).join(", ")}` : null;
      break;
    case "conciliacion.ignorar":
    case "conciliacion.dejar_de_ignorar": {
      const lineas = Array.isArray(d.lineas) ? `Líneas ${d.lineas.join(", ")}` : d.linea != null ? `Línea ${s("linea")}` : null;
      extra = [lineas, s("nota")].filter(Boolean).join(" · ");
      break;
    }
  }
  if (!extra && cambiados.length) extra = `Cambió ${unir(cambiados)}`;
  else if (extra && cambiados.length && accion.endsWith(".editar")) extra = `${extra} · Cambió ${unir(cambiados)}`;
  if (accion === "extracto.editar_linea" && d.linea != null) extra = `Línea ${s("linea")}${cambiados.length ? `: cambió ${unir(cambiados)}` : ""}`;
  return { titulo, extra: extra || null };
}
