# Tesorería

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
| `backup` | `pg_dump` al iniciar y cada día a las 02:00 en `./backups`, rotación según `BACKUP_RETENTION_DAYS` |

Actualizar a una nueva versión: `git pull && docker compose up -d --build`
(las migraciones se aplican solas).

### Restaurar un backup

```bash
docker compose stop app
docker compose exec -T db pg_restore -U tesoreria -d tesoreria --clean --if-exists < backups/tesoreria-AAAAMMDD-HHMMSS.dump
docker compose start app
```

## Notas

- Contraseñas con bcrypt (no MD5).
- Importes en `Decimal(18,2)`; fechas de negocio como `date`.
- Next.js 16 con Cache Components: ver `AGENTS.md` y `node_modules/next/dist/docs/`.
