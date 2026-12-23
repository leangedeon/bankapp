# BankApp — Requerimientos y decisiones

Última actualización: 2026-12-08

## Stack e infraestructura

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- PostgreSQL 16 + Prisma (migraciones versionadas)
- Docker Compose: `app`, `db`, `caddy` (proxy)
- Servidor del cliente: **Linux**, acceso **solo desde la red interna**
- Emails: Nodemailer + Gmail (cuenta, contraseña de aplicación, servidor, puerto y
  remitente se cargan en Configuración; la clave se guarda cifrada y no se muestra)
- Contraseñas: **bcrypt/argon2** (no MD5), con reseteo por email
- Importes: `Decimal(18,2)`; fechas de negocio como `date` (sin hora ni zona horaria)

## Estructura

- Sociedad → N cuentas bancarias → 1 o 2 cuentas por moneda (ARS / USD)
- Los movimientos se registran sobre la cuenta-moneda
- ABM de cuentas contables (código + descripción); cada movimiento lleva una

## Movimientos

Campos: tipo (ingreso/egreso), fecha (el nombre del día se calcula), detalle,
detalle original (inmutable), medio de pago, tipo de cheque, moneda (de la
cuenta), importe, número de cheque, cuenta contable, observaciones (opcional).

- **Medios de pago:** efectivo, cheque (físico / electrónico), transferencia,
  débito automático, gasto bancario (comisiones, impuestos).
- **Egreso** → número de **orden de pago**.
- **Ingreso** → **cliente** (por nombre) + número de **recibo** (se puede
  completar después).
- **Cheques:** fecha de pago original (inmutable) + fecha de pago efectiva
  (editable para coincidir con el extracto; hasta +30 días).
- Historial de cambios por campo (usuario, fecha/hora, valor anterior/nuevo).

### Estados

Dos dimensiones independientes:

| Control | Efecto |
|---|---|
| `pendiente_control` | Visible para Validador y Tesorero |
| `aprobado` | Pasa al maestro de movimientos |
| `rechazado` | Se guarda **con motivo obligatorio**; **no afecta saldos** |

| Conciliación | Efecto |
|---|---|
| `sin_conciliar` / `conciliado` | Según se cruce con una línea de extracto |

## Usuarios, roles y accesos

| Rol | Alcance |
|---|---|
| Administrador | Todo; único que crea sociedades y cuentas bancarias; ve todas las cuentas |
| Tesorero | Todo menos usuarios y roles; maestro + pendientes de sus cuentas |
| Validador | Solo bandeja de pendientes de sus cuentas: aprobar / rechazar con motivo |

- Acceso granular por sociedad → cuenta bancaria → moneda.
- Flag por usuario para ver el tablero de control (Admin/Tesorero).
- Log de auditoría de toda acción, por usuario y fecha.

## Conciliación con extracto

- Import de PDF por banco (formatos a relevar; ver pendientes).
- Cruce automático por importe + fecha + detalle original; conciliación
  manual del resto. Reporte de movimientos sin par en ambos sentidos.
- Editar el detalle no rompe el cruce (se usa `detalle_original`).

## Compromisos y proyección

- Préstamos, leasing, etc.: N cuotas generadas, con importe y fecha editables.
- **Saldo proyectado** de una cuenta a una fecha = saldo real + cheques
  pendientes (por fecha efectiva) + cuotas y movimientos proyectados.

## Consultas y tablero

- **Cuenta contable por rango:** desde-hasta, total de ingresos, egresos y
  neto, **separado por moneda (sin conversión)**.
- **Tablero:** saldos del día por sociedad; cheques en cartera por sociedad;
  **necesidad al 31/12 = suma de egresos comprometidos hasta esa fecha**
  (cheques emitidos no cobrados + cuotas + egresos proyectados), por
  sociedad y moneda.

## Pendientes

- [ ] Extractos PDF de ejemplo de cada banco (cliente los envía).
- [ ] HTTPS en red interna: certificado propio del cliente, CA interna de
      Caddy (requiere instalarla en los equipos) o HTTP plano en la LAN.
      No bloquea; se define antes del deploy.

## Decisiones cerradas

- Los movimientos `pendiente_control` **se incluyen** en el saldo proyectado
  (mostrados aparte del saldo aprobado). Los `rechazado` nunca.
- **Comprobantes:** ingreso → cliente + N° de recibo; egreso → N° de orden de
  pago. Débito automático y gasto bancario no los exigen. El recibo es opcional
  al cargar: se completa al conciliar o después, en el maestro (filtro
  "Ingresos sin N° de recibo").
- **Clientes:** por ahora solo nombre. Se eligen o se crean desde el mismo campo
  del ingreso. No se repiten: se comparan sin acentos, mayúsculas ni signos. El
  código de cliente anterior se conserva en los movimientos que ya lo tenían.
- **Control cruzado:** nadie aprueba ni rechaza un movimiento que cargó él mismo.
- **Rechazados:** quedan guardados con motivo y no suman a saldos. El
  tesorero puede corregirlos y reenviarlos a control. Al rechazar no se
  manda email (tampoco al rechazar un cheque): quien lo cargó lo ve en Inicio.
  El único email del sistema es el de restablecer la contraseña.
- **Aprobados:** se pueden editar y siguen aprobados; todo cambio queda en el
  historial. El detalle original y la fecha de pago original quedan fijos
  desde la aprobación (mientras está pendiente, se corrigen junto con los
  actuales).
- **Validador:** solo ve los pendientes de sus cuentas; no accede al maestro.
- **Importes:** se aceptan "1.234,56", "2.500" (= 2500) y "1234.56".
- **Cheques:** dos carteras (recibidos = ingresos no acreditados; emitidos =
  egresos no debitados). Estado del cheque: *en cartera* o *imputado*.
  Imputar fija la fecha de pago efectiva = fecha del extracto; reprogramar
  cambia la efectiva prevista; ambas no pueden ser anteriores a la original.
  Vencimiento = fecha de pago original + 30 días (alerta 48 hs
  antes). Los movimientos rechazados no cuentan en cartera. Los listados van por
  fecha de pago, con filtros por empresa, cliente y fecha.
- **Saldo en cartera:** a una fecha (hacia atrás se reconstruye; hacia adelante
  se descuentan los que se cobran o pagan hasta ese día; los que ya pasaron su
  fecha de pago sin impactar siguen contando) o entre fechas de pago.
- **Compromisos (préstamos, leasing, otros previstos):** cuotas mensuales
  generadas desde la primera (día 31 → último día del mes). Cada cuota
  guarda fecha e importe originales y actuales (editables mientras está
  proyectada); se puede actualizar el importe desde la cuota N.
  Registrar el pago crea un movimiento real que pasa por control; la cuota
  toma la fecha e importe reales. Si ese movimiento se rechaza, la cuota se
  puede volver a proyectar. Cancelar anula las cuotas no pagadas. Un
  movimiento futuro puntual se carga como compromiso "Otro" de 1 cuota.
  Medios admitidos para cuotas: débito automático, transferencia, efectivo.
- **Proyección:** cuentan las cuotas proyectadas (y las pagadas cuyo
  movimiento fue rechazado) de compromisos no cancelados.
- **Saldo real a una fecha:** saldo inicial + movimientos aprobados que ya
  impactaron en el banco (fecha de impacto: la del movimiento; en cheques,
  la efectiva y solo si están imputados). El saldo inicial ya contiene lo
  impactado hasta su fecha.
- **Saldo proyectado a X (futura):** saldo real hoy + aprobados con fecha
  futura + cheques en cartera (por fecha efectiva, aunque esté vencida) +
  cuotas por pagar + pendientes de control. Lo no impactado se proyecta sin
  importar si su fecha es anterior al saldo inicial. Fecha pasada → saldo
  real histórico.
- **Plata necesaria a X (tablero, default 31/12):** suma de egresos
  comprometidos aún no impactados hasta X (cheques emitidos, cuotas,
  egresos con fecha futura, pendientes de control), por sociedad y moneda;
  se muestra junto al saldo real de hoy y los ingresos esperados.
- **Consulta por cuenta contable:** ingresos, egresos y neto entre dos
  fechas por fecha del movimiento; solo aprobados u opcionalmente también
  pendientes; pesos y dólares por separado, sin conversión.
- **Extractos:** se importan PDFs digitales del homebanking y se leen en el
  servidor (pdf.js, sin servicios externos ni OCR). Formatos soportados:
  Santander "Mi resumen de cuenta" (movimientos en pesos y en dólares; se
  ignoran las páginas de tarjetas). Cuenta detectada por CBU o número, o
  elegida a mano. Validación: saldo inicial + movimientos = saldo de cada
  línea y saldo final; las líneas que no cierran se marcan. Se guarda el PDF
  original en la base. Un mismo PDF no se importa dos veces por cuenta.
- **Conciliación:** extracto en revisión → confirmado (si los saldos no
  cierran, se puede forzar con confirmación explícita). Cruce automático
  solo si es inequívoco (mismo importe y signo, fecha ±7 días; cheques entre
  la fecha original y +35 días; suma puntos por comprobante, texto del banco
  ya visto y detalle parecido). Al conciliar: el movimiento guarda el texto
  del banco (`detalleExtracto`), su fecha se alinea con la del extracto (los
  cheques se imputan) y queda en el historial. Las líneas sin movimiento se
  pueden vincular a mano, crear como movimiento (pendiente de control) o
  ignorar con motivo. Vista "en el maestro y no en el extracto" para el
  período.
- **Estados de línea al importar:** cada línea pendiente se marca como
  *OK* (bien leída y, ya confirmado el extracto, con una coincidencia clara
  en el maestro), *Duplicada* (la misma fecha, importe, comprobante y texto
  ya figura en un extracto anterior de la cuenta; se marca siempre la del
  extracto más nuevo) o *A revisar* (el saldo no cierra, no hay movimiento
  que coincida o hay varios posibles).
- **Selección de líneas:** en revisión se eligen las líneas a confirmar (por
  defecto todas menos las duplicadas); las no elegidas quedan ignoradas con
  nota. Ya confirmado, sobre las seleccionadas se puede: confirmar la
  conciliación propuesta (solo las de coincidencia clara), crear movimientos
  en lote (gasto bancario o débito automático, con una cuenta contable) o
  ignorarlas / reactivarlas.
- **Cheques rechazados:** un cheque en cartera o imputado (no conciliado) se
  puede marcar como rechazado con fecha y motivo. Queda fuera de saldos,
  proyecciones, comprometido, consulta por cuenta contable y conciliación.
  Se puede deshacer (vuelve a cartera). Vista "Rechazados" en Cheques con
  filtro por fecha de rechazo y por tipo (recibidos / emitidos).
- **Seguimiento de cheques rechazados:** módulo aparte. Por cheque: N° y fecha de
  nota de débito interna, fecha de pago al proveedor, N° de orden de pago, fecha
  de cobro, fecha de devolución física / endoso, a quién y cuándo se entregó, y
  notas (usuario, fecha, texto; no se borran). Se cierra y se reabre; la lista
  muestra los abiertos y permite ver los cerrados o el historial completo.
- **Fecha de cierre:** por cuenta y moneda; la fijan administrador o tesorero.
  Cambiar algo de esa fecha para atrás no se bloquea, pero exige confirmar un
  aviso rojo con casilla obligatoria y queda en la auditoría. No lo pide
  completar un recibo vacío (no cambia saldos).
- **Imprimir y exportar:** todas las pantallas se imprimen y se bajan en PDF o
  Excel, con los filtros aplicados y todas las filas. Se genera en el navegador.
- **Cuentas contables:** solo el administrador las crea y edita; el tesorero las
  ve.
- **Auditoría:** se muestra una descripción legible de cada acción (p.ej.
  "Se editó un movimiento · Cambió fecha y detalle"); el JSON completo se
  sigue guardando en la base. Buscador por palabra clave sobre la acción,
  el usuario, la entidad, la IP y el contenido del detalle.
- **Control de pendientes:** quien cargó un movimiento puede aprobarlo o
  rechazarlo. Cada usuario ve, abre, aprueba, rechaza y edita solo los
  movimientos de las cuentas a las que tiene acceso (el administrador, todas;
  el tesorero, normalmente casi todas; el validador, algunas). Todo queda en
  la auditoría. El tablero muestra la cantidad total de pendientes del
  sistema.
- **Filtros:** los buscadores filtran mientras se escribe (Auditoría,
  Movimientos, Cuentas contables) y los selects y fechas de todos los
  filtros se aplican solos al cambiarlos, conservando los demás filtros.
- **Configuración (solo administrador):** sección para parámetros del
  sistema (hoy, la cuenta de correo).
- **Backups:** a cargo del cliente, que copia la máquina virtual completa.
  BankApp no los genera ni los restaura (el módulo se quitó el 2026-12-18). La
  tabla `backups` queda sin uso y la auditoría anterior se sigue mostrando.
- **Evolución de saldos** (Consultas): gráfico de barras verticales
  con el saldo real al cierre de cada período: día, semana, mes o trimestre,
  el más fino que entre en pantalla (movimientos aprobados ya impactados; cheques solo imputados; sin
  rechazados) hasta hoy (barra propia) y, en barras claras con borde, el saldo proyectado después
  (cuotas de compromisos, cheques en cartera, movimientos futuros y
  pendientes, con el criterio de Saldo proyectado; lo vencido sin impactar se
  aplica mañana). Un gráfico por moneda (sin conversión). Filtros: rango de
  fechas (máx. 3 años, pasado y futuro; al entrar, último mes y próximo año;
  atajos hacia atrás y hacia adelante),
  sociedades y cuentas con selección múltiple, y "Ver por" cuenta, sociedad o
  total. Hasta 8 series por gráfico; cada entidad mantiene su color al
  filtrar. Tooltip con todas las series del período y tabla con los datos diarios.
  Los filtros de sociedades y cuentas se confirman con "Aplicar" (Cancelar,
  Escape o un clic afuera vuelven a lo aplicado); el resto se aplica solo.
- **Cuotas en la conciliación**: una línea del extracto puede ser el débito
  (o crédito) de una cuota de préstamo/leasing. Se sugieren las cuotas sin
  pagar de la misma cuenta, mismo sentido, fecha a ±15 días e importe igual o
  parecido (±20%; primero las de importe exacto).
  - Línea pendiente → "Pagar cuota": paga la cuota con la fecha e importe del
    banco (crea el movimiento "<compromiso> — cuota N/M", pendiente de
    control) y lo concilia con la línea, en una transacción. Si el medio de
    pago del compromiso pide comprobante, se pide el N° de orden de pago (o
    cliente y, si se tiene, el recibo cuando es un ingreso).
  - Línea ya conciliada con un movimiento que no es pago de cuota (p.ej.
    creado desde el extracto) → "Vincular": la cuota queda pagada con ese
    movimiento, sin crear otro. Se puede deshacer con "Desvincular cuota" (la
    cuota vuelve a su fecha e importe proyectados); si el movimiento se creó
    al pagar la cuota, se revierte rechazándolo en control.
  - En los dos casos la cuota deja de contar en el saldo proyectado.
- **Ayuda:** guías paso a paso con capturas y buscador, para personas sin
  conocimientos previos. Cada usuario ve solo la ayuda de los módulos a los que
  accede (mismos permisos que el menú); el administrador, toda. El filtro se
  aplica en el servidor a textos, buscador e imágenes. Contenido en
  `src/lib/ayuda/contenido/`; capturas en `content/ayuda/img/` (con sus medidas
  en `imagenes.json`), tomadas con datos de demostración. Al cambiar una
  pantalla hay que actualizar su guía y su captura.
