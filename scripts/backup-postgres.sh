#!/usr/bin/env bash
set -euo pipefail

# Backup harian PostgreSQL untuk Desa Apps (staging/uji coba 1 bulan)
# Jalankan lewat cron di VPS, contoh setiap jam 02:00 pagi:
#   0 2 * * * /opt/desa-apps/scripts/backup-postgres.sh >> /var/log/desa-backup.log 2>&1

APP_DIR="${APP_DIR:-/opt/desa-apps}"
BACKUP_DIR="${BACKUP_DIR:-/opt/backups/desa-apps}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.staging.yml}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

set -a
source "$APP_DIR/.env"
set +a

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="$BACKUP_DIR/desa_apps_${TIMESTAMP}.sql.gz"

cd "$APP_DIR"
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges \
  | gzip > "$BACKUP_FILE"

chmod 600 "$BACKUP_FILE"

# Hapus backup lebih lama dari RETENTION_DAYS hari
find "$BACKUP_DIR" -type f -name "desa_apps_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

echo "[$(date -Iseconds)] Backup berhasil: $BACKUP_FILE"
