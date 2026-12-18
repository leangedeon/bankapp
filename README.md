# BankApp

Sistema de control de ingresos y egresos multi-sociedad.
Requerimientos y decisiones: [docs/requerimientos.md](docs/requerimientos.md).

**Stack:** Next.js 16 · TypeScript · Tailwind 4 + shadcn/ui · PostgreSQL 16 · Prisma 7 · Docker Compose

## Desarrollo local

Requisitos: Node 22, Docker.

```bash
cp .env.example .env        # completar claves
npm install                 # también genera el cliente de Prisma
npm run db:up               # Postgres en localhost:5433
npm run db:migrate          # aplica migraciones
npm run db:seed             # crea el admin inicial (ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                 # http://localhost:3000
```

Después, para el día a día alcanza con un solo comando: `npm start` levanta
la base (espera a que esté lista), aplica las migraciones pendientes y arranca
la app en http://localhost:3200. Docker Desktop tiene que estar abierto.
`npm stop` corta todo: la app (aunque esté en otra terminal) y los
contenedores (los datos quedan guardados).

Otros: `npm run db:studio`, `npm run typecheck`, `npm run lint`.

## Instalación en el servidor (Linux)

```bash
cp .env.example .env        # definir claves reales, APP_URL y APP_PORT
docker compose up -d --build
```

Servicios:

| Servicio | Función |
|---|---|
| `db` | PostgreSQL 16 (volumen `pgdata`, sin puerto expuesto) |
| `migrate` | Aplica migraciones y crea el admin inicial; termina al finalizar |
| `app` | Next.js en `APP_PORT` (default 3000). Healthcheck: `/api/health` |
| `backup` | `pg_dump` al iniciar, cada día a la hora configurada y a pedido ("Hacer backup ahora"), en la carpeta `BACKUP_DIR` del servidor (por defecto `./backups`). Hora y retención se ajustan en **Configuración** |

Actualizar a una nueva versión: `git pull && docker compose up -d --build`
(las migraciones se aplican solas).

### Restaurar un backup

Desde la app: **Configuración → Backups → Restaurar** (hace antes un backup de
seguridad y conserva la auditoría). Manualmente:

```bash
docker compose stop app
docker compose exec -T db pg_restore -U bankapp -d bankapp --clean --if-exists --no-owner < $BACKUP_DIR/bankapp-AAAAMMDD-HHMMSS.dump
docker compose start app
```

## Autenticación y permisos

- Usuario y contraseña propios (sin proveedores externos). Contraseñas con
  bcrypt; sesiones en la tabla `sesiones` (cookie httpOnly, 12 h desde la
  última actividad).
- Reseteo por email con token de un solo uso (60 min). Sin SMTP configurado,
  el email se escribe en el log del servidor.
- Bloqueo de 15 min tras 5 intentos fallidos por email.
- Permisos por rol en `src/lib/auth/permissions.ts`; acceso a datos por
  cuenta-moneda en `src/lib/access.ts`. Toda server action verifica permisos.
- Todo cambio queda en `audit_log` (visible en **Auditoría**).

## Notas

- Importes en `Decimal(18,2)`; fechas de negocio como `date`.
- Next.js 16 **sin** Cache Components: todas las pantallas se renderizan por
  request (datos y permisos siempre frescos). Ver `AGENTS.md` y
  `node_modules/next/dist/docs/` antes de usar APIs de Next.
- Formularios: usar `ActionForm` (`src/components/form.tsx`), que no vacía los
  campos ante errores de validación y envía por POST aunque la página no
  haya terminado de cargar.
