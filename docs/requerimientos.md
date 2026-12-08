# Sistema de Tesorería — Requerimientos y decisiones

Última actualización: 2026-12-08

## Stack e infraestructura

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- PostgreSQL 16 + Prisma (migraciones versionadas)
- Docker Compose: `app`, `db`, `caddy` (proxy), `backup` (pg_dump diario con retención)
- Servidor del cliente: **Linux**, acceso **solo desde la red interna**
- Emails: Nodemailer + Gmail (contraseña de aplicación)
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
- **Ingreso** → código de cliente + número de **recibo**.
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
