#!/bin/sh
# Backup diario de Postgres (formato custom, restaurable con pg_restore).
# Hace un backup al iniciar y luego uno por día a las 02:00.
set -eu

RETENTION="${BACKUP_RETENTION_DAYS:-14}"
DIR=/backups

do_backup() {
  ts=$(date +%Y%m%d-%H%M%S)
  file="$DIR/tesoreria-$ts.dump"
  if pg_dump -Fc -f "$file.tmp"; then
    mv "$file.tmp" "$file"
    echo "[backup] OK $file ($(du -h "$file" | cut -f1))"
  else
    rm -f "$file.tmp"
    echo "[backup] ERROR al generar backup" >&2
  fi
  find "$DIR" -name 'tesoreria-*.dump' -mtime +"$RETENTION" -delete
}

mkdir -p "$DIR"
do_backup

last_day=""
while true; do
  sleep 60
  if [ "$(date +%H)" = "02" ] && [ "$(date +%F)" != "$last_day" ]; then
    last_day=$(date +%F)
    do_backup
  fi
done
