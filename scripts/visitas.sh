#!/usr/bin/env bash
# Visitantes del portal según los registros del servidor. Solo lee: no cambia nada allá.
# Los registros (con direcciones IP) se bajan a una carpeta temporal y se borran al terminar.
# Uso (pide la contraseña de «administrador»):  bash scripts/visitas.sh
set -euo pipefail
SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cat > "$TMP/remoto.sh" <<'REMOTO'
set -euo pipefail
umask 077
OUT=/tmp/visitas.log
: > "$OUT"
# El contenedor del portal es el que tiene nuestro nginx.conf.
for c in $(docker ps --format '{{.Names}}'); do
  if docker exec "$c" grep -q 'Pilo2' /etc/nginx/conf.d/default.conf 2>/dev/null; then
    echo "Portal en el contenedor $c (creado $(docker inspect -f '{{.Created}}' "$c" | cut -c1-10))"
    docker logs "$c" 2>/dev/null >> "$OUT" || true
  fi
done
# Si hay un servidor web delante, suele guardar más historia.
for f in /var/log/nginx/*access*log* /var/log/apache2/*access*log*; do
  [ -f "$f" ] || continue
  echo "Otro registro: $f ($(zcat -f "$f" | wc -l) líneas, no se mezcla)"
done
gzip -f "$OUT"
chown "${SUDO_USER:-root}" "$OUT.gz"
echo "Líneas leídas: $(zcat "$OUT.gz" | wc -l)"
REMOTO

scp -q "$TMP/remoto.sh" "$SRV:/tmp/visitas-remoto.sh"
ssh -t "$SRV" "sudo bash /tmp/visitas-remoto.sh; e=\$?; rm -f /tmp/visitas-remoto.sh; exit \$e"
scp -q "$SRV:/tmp/visitas.log.gz" "$TMP/visitas.log.gz"
ssh "$SRV" "rm -f /tmp/visitas.log.gz"

# Base pública de países por dirección IP (DB-IP, CC BY 4.0). Se consulta aquí: ninguna IP sale de este equipo.
curl -fsS "https://download.db-ip.com/free/dbip-country-lite-$(date +%Y-%m).csv.gz" -o "$TMP/paises.csv.gz" \
  || { echo "No se pudo bajar la base de países: saldrán sin identificar."; rm -f "$TMP/paises.csv.gz"; }
python3 -I "$AQUI/visitas.py" "$TMP/visitas.log.gz" $([ -f "$TMP/paises.csv.gz" ] && echo "$TMP/paises.csv.gz")
