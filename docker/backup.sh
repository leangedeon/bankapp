#!/bin/sh
# Backups de Postgres (formato custom, restaurable con pg_restore).
#
# - Hace un backup al iniciar y luego uno por día a la hora configurada.
# - La hora y los días de retención se leen de la tabla `configuracion`
#   (pantalla Configuración); si no están, se usan los valores del entorno.
# - "Hacer backup ahora" desde la app deja la clave `backup.solicitado`;
#   este script la detecta (cada 5 s), hace el backup y la borra.
# - Cada backup queda registrado en la tabla `backups`.
# - "Restaurar" desde la app deja la clave `backup.restaurar` con el archivo:
#   se valida en una base temporal, se exige que sea de la misma versión del
#   sistema, se hace un backup de seguridad y se restaura en una transacción.
#   La auditoría y el historial de backups se conservan.
# - Junto a cada backup se guarda `<archivo>.version` con la versión del
#   sistema (última migración) que contiene; la app lo usa para mostrar solo
#   los backups que se pueden restaurar.
# - La carpeta /backups es la que se monta desde el servidor (BACKUP_DIR).
set -u

DIR=/backups
RETENTION_ENV="${BACKUP_RETENTION_DAYS:-14}"
HORA_ENV="${BACKUP_HOUR:-2}"

q() { psql -X -tAq -v ON_ERROR_STOP=1 -c "$1" 2>/dev/null; }

config() {
  # Valor numérico de la clave, o el valor por defecto si no existe / falla.
  v=$(q "SELECT valor #>> '{}' FROM configuracion WHERE clave = '$1'")
  case "$v" in ''|*[!0-9]*) echo "$2" ;; *) echo "$v" ;; esac
}

registrar() { # origen ok archivo bytes mensaje
  # fecha en UTC, como la guarda Prisma (la base corre en hora argentina).
  q "INSERT INTO backups (fecha, origen, ok, archivo, bytes, mensaje)
     VALUES (now() AT TIME ZONE 'UTC', '$1', $2, NULLIF('$3',''), NULLIF('$4','')::bigint, NULLIF('$(echo "$5" | sed "s/'/''/g")',''))" >/dev/null || true
}

# Versión del sistema (última migración aplicada) contenida en un backup.
version_de() {
  pg_restore -a -t _prisma_migrations -f - "$1" 2>/dev/null | grep -oE '[0-9]{14}_[a-z0-9_]+' | sort | tail -1
}

guardar_version() { # archivo
  v=$(version_de "$1")
  [ -n "$v" ] && printf '%s\n' "$v" >"$1.version.tmp" && mv "$1.version.tmp" "$1.version"
}

# Completa la versión de los backups que no la tienen (p.ej. anteriores a esta función).
completar_versiones() {
  for f in "$DIR"/bankapp-*.dump; do
    [ -f "$f" ] && [ ! -f "$f.version" ] && guardar_version "$f"
  done
}

do_backup() { # origen
  ts=$(date +%Y%m%d-%H%M%S)
  nombre="bankapp-$ts.dump"
  file="$DIR/$nombre"
  if err=$(pg_dump -Fc -f "$file.tmp" 2>&1); then
    mv "$file.tmp" "$file"
    guardar_version "$file"
    bytes=$(stat -c %s "$file" 2>/dev/null || wc -c <"$file")
    echo "[backup] OK $file ($bytes bytes)"
    registrar "$1" true "$nombre" "$bytes" ""
    ULTIMO="$nombre"
  else
    rm -f "$file.tmp"
    echo "[backup] ERROR: $err" >&2
    registrar "$1" false "" "" "$err"
    ULTIMO=""
  fi
  dias=$(config backup.retencion_dias "$RETENTION_ENV")
  find "$DIR" -name 'bankapp-*.dump' -mtime +"$dias" -delete
  for v in "$DIR"/bankapp-*.dump.version; do
    [ -f "$v" ] && [ ! -f "${v%.version}" ] && rm -f "$v"
  done
}

lit() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/''/g")"; } # literal SQL

resultado_restauracion() { # ok usuario archivo seguridad mensaje
  detalle="jsonb_build_object('ok', $1, 'archivo', $(lit "$3"), 'seguridad', NULLIF($(lit "$4"), ''), 'mensaje', NULLIF($(lit "$5"), ''), 'fecha', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"'))"
  q "INSERT INTO configuracion (clave, valor, actualizado_en, actualizado_por_id)
     VALUES ('backup.restauracion', $detalle, now() AT TIME ZONE 'UTC', (SELECT id FROM usuarios WHERE id = $2))
     ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = EXCLUDED.actualizado_en, actualizado_por_id = EXCLUDED.actualizado_por_id" >/dev/null
  q "INSERT INTO audit_log (usuario_id, accion, entidad, detalle, fecha)
     VALUES ((SELECT id FROM usuarios WHERE id = $2), 'backup.restaurar_resultado', 'backup', $detalle, now() AT TIME ZONE 'UTC')" >/dev/null
}

restaurar() {
  archivo=$(q "SELECT valor->>'archivo' FROM configuracion WHERE clave = 'backup.restaurar'")
  [ -z "$archivo" ] && return
  usuario=$(q "SELECT COALESCE(valor->>'usuarioId', 'NULL') FROM configuracion WHERE clave = 'backup.restaurar'")
  case "$usuario" in ''|*[!0-9]*) usuario=NULL ;; esac
  q "DELETE FROM configuracion WHERE clave = 'backup.restaurar'" >/dev/null
  echo "[restaurar] Pedido: $archivo"

  if ! echo "$archivo" | grep -Eq '^bankapp-[0-9]{8}-[0-9]{6}\.dump$' || [ ! -f "$DIR/$archivo" ]; then
    resultado_restauracion false "$usuario" "$archivo" "" "El archivo no existe en la carpeta de backups."
    return
  fi

  # 1. Validar el archivo restaurándolo en una base temporal.
  tmp="${PGDATABASE}_restauracion"
  psql -X -q -d postgres -c "DROP DATABASE IF EXISTS \"$tmp\"" >/dev/null 2>&1
  if ! psql -X -q -d postgres -c "CREATE DATABASE \"$tmp\"" >/dev/null 2>&1 ||
     ! err=$(pg_restore -d "$tmp" --no-owner -1 "$DIR/$archivo" 2>&1); then
    psql -X -q -d postgres -c "DROP DATABASE IF EXISTS \"$tmp\"" >/dev/null 2>&1
    resultado_restauracion false "$usuario" "$archivo" "" "El archivo no se pudo leer (¿está dañado?): $(echo "$err" | head -3)"
    return
  fi

  # 2. Misma versión del sistema (misma última migración).
  version_backup=$(psql -X -tAq -d "$tmp" -c "SELECT max(migration_name) FROM _prisma_migrations WHERE finished_at IS NOT NULL" 2>/dev/null)
  psql -X -q -d postgres -c "DROP DATABASE IF EXISTS \"$tmp\"" >/dev/null 2>&1
  version_actual=$(q "SELECT max(migration_name) FROM _prisma_migrations WHERE finished_at IS NOT NULL")
  if [ "$version_backup" != "$version_actual" ]; then
    resultado_restauracion false "$usuario" "$archivo" "" "El backup es de otra versión del sistema (${version_backup:-desconocida}); la actual es $version_actual. Solo se restauran backups de la misma versión."
    return
  fi

  # 3. Backup de seguridad del estado actual.
  do_backup PRE_RESTAURACION
  seguridad="$ULTIMO"
  if [ -z "$seguridad" ]; then
    resultado_restauracion false "$usuario" "$archivo" "" "No se pudo hacer el backup de seguridad previo: no se restauró nada."
    return
  fi

  # 4. Guardar auditoría e historial de backups (deben sobrevivir a la restauración).
  q "DROP SCHEMA IF EXISTS restauracion_tmp CASCADE; CREATE SCHEMA restauracion_tmp;
     CREATE TABLE restauracion_tmp.audit_log AS SELECT * FROM audit_log;
     CREATE TABLE restauracion_tmp.backups AS SELECT id, fecha, origen::text AS origen, archivo, bytes, ok, mensaje FROM backups;" >/dev/null

  # 5. Restaurar todo en una sola transacción (si falla, la base queda como estaba).
  if ! err=$(pg_restore -d "$PGDATABASE" --clean --if-exists --no-owner -1 "$DIR/$archivo" 2>&1); then
    q "DROP SCHEMA IF EXISTS restauracion_tmp CASCADE" >/dev/null
    resultado_restauracion false "$usuario" "$archivo" "$seguridad" "Falló la restauración; la base quedó sin cambios: $(echo "$err" | head -3)"
    return
  fi

  # 6. Reponer la auditoría y el historial de backups posteriores al backup restaurado.
  q "BEGIN;
     INSERT INTO audit_log (id, usuario_id, accion, entidad, entidad_id, detalle, ip, fecha)
       SELECT a.id, (SELECT u.id FROM usuarios u WHERE u.id = a.usuario_id), a.accion, a.entidad, a.entidad_id, a.detalle, a.ip, a.fecha
       FROM restauracion_tmp.audit_log a WHERE a.id NOT IN (SELECT id FROM audit_log);
     SELECT setval(pg_get_serial_sequence('audit_log', 'id'), GREATEST((SELECT max(id) FROM audit_log), 1));
     INSERT INTO backups (id, fecha, origen, archivo, bytes, ok, mensaje)
       SELECT b.id, b.fecha, b.origen::\"OrigenBackup\", b.archivo, b.bytes, b.ok, b.mensaje
       FROM restauracion_tmp.backups b WHERE b.id NOT IN (SELECT id FROM backups);
     SELECT setval(pg_get_serial_sequence('backups', 'id'), GREATEST((SELECT max(id) FROM backups), 1));
     DELETE FROM configuracion WHERE clave IN ('backup.solicitado', 'backup.restaurar');
     DROP SCHEMA restauracion_tmp CASCADE;
     COMMIT;" >/dev/null || echo "[restaurar] Aviso: no se pudo reponer la auditoría" >&2

  echo "[restaurar] OK: $archivo (seguridad: $seguridad)"
  resultado_restauracion true "$usuario" "$archivo" "$seguridad" ""
}

mkdir -p "$DIR"
if ! touch "$DIR/.escritura" 2>/dev/null; then
  echo "[backup] ERROR: no se puede escribir en $DIR (revisá BACKUP_DIR y sus permisos)" >&2
fi
rm -f "$DIR/.escritura"

completar_versiones
do_backup PROGRAMADO
last_day=""

while true; do
  sleep 5
  restaurar
  if [ -n "$(q "SELECT 1 FROM configuracion WHERE clave = 'backup.solicitado'")" ]; then
    do_backup MANUAL
    # Se borra al final: la app muestra "Generando backup…" hasta que el archivo ya está listo.
    q "DELETE FROM configuracion WHERE clave = 'backup.solicitado'" >/dev/null
  fi
  hora=$(config backup.hora "$HORA_ENV")
  if [ "$(date +%H | sed 's/^0//')" = "$hora" ] && [ "$(date +%F)" != "$last_day" ]; then
    last_day=$(date +%F)
    do_backup PROGRAMADO
  fi
done
