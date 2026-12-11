#!/usr/bin/env bash
# Pilo · eliminación de cuenta (0312) en producción (pila exc75yz…):
#   - migración 0312: la tabla de solicitudes de eliminación;
#   - función de borde NUEVA `pilo-privacidad`. Envía los correos con la función `correos`.
#     Lo pendiente se avisa a habeasdata@udes.edu.co (cambie PILO_HABEAS_CORREO en el contenedor).
#   La web (/pilo-eliminar-cuenta y la política) se publica aparte, con el resto del portal.
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»: ssh, scp y sudo):
#   bash supabase/actualizar-pilo-privacidad.sh
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
TMPR="$(mktemp)"
STAMP="$(date +%Y%m%d-%H%M)"
SQL="$AQUI/migrations/0312_pilo_eliminar_cuenta.sql"

for f in "$SQL" "$AQUI/functions/pilo-privacidad/index.ts" "$AQUI/functions/pilo-privacidad/logica.ts"; do
  [ -f "$f" ] || { echo "Falta $f"; exit 1; }
done

echo "1/2 Copiando al servidor (carpeta temporal)…"
ssh "$SRV" "rm -rf /tmp/pilopriv-nuevo && mkdir -p /tmp/pilopriv-nuevo/pilo-privacidad"
scp "$AQUI"/functions/pilo-privacidad/*.ts "$SRV:/tmp/pilopriv-nuevo/pilo-privacidad/"
scp "$SQL" "$SRV:/tmp/pilopriv-nuevo/0312.sql"

cat > "$TMPR" <<'REMOTO'
set -euo pipefail
STAMP="$1"
RAIZ=/data/coolify/services/exc75yzkfkbkoglxzpckecjp
BASE=$RAIZ/volumes/functions
RESP=$RAIZ/backups-funciones/$STAMP
CONT=supabase-edge-functions-exc75yzkfkbkoglxzpckecjp
DB=supabase-db-exc75yzkfkbkoglxzpckecjp
NUEVO=/tmp/pilopriv-nuevo
psqlq() { docker exec -i "$DB" psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }

[ "$(psqlq -c "select to_regclass('public.correo_codigos') is not null")" = "t" ] \
  || { echo "FALTA la migración 0175 (códigos por correo): no se instala nada."; exit 1; }
[ -d "$BASE/correos" ] || { echo "FALTA la función correos: no se instala nada."; exit 1; }

echo "2/2 Aplicando 0312 e instalando pilo-privacidad…"
# Si la tabla ya existe (por ejemplo, creada desde el editor SQL), la migración la aplica su dueño.
DUENO=$(psqlq -c "select tableowner from pg_tables where schemaname='public' and tablename='pilo_solicitudes_eliminacion'")
[ -n "$DUENO" ] && echo "  la tabla ya existe; dueño: $DUENO"
docker exec -i "$DB" psql -U "${DUENO:-postgres}" -d postgres -v ON_ERROR_STOP=1 < "$NUEVO/0312.sql" >/dev/null
echo "  migración aplicada"
sed -i 's/\r$//' "$NUEVO"/pilo-privacidad/*.ts
mkdir -p "$RESP"
[ -d "$BASE/pilo-privacidad" ] && cp -a "$BASE/pilo-privacidad" "$RESP/pilo-privacidad" || true
mkdir -p "$BASE/pilo-privacidad"
cp "$NUEVO"/pilo-privacidad/*.ts "$BASE/pilo-privacidad/"
chown -R --reference="$BASE/correos" "$BASE/pilo-privacidad"
docker restart "$CONT" >/dev/null; echo "  reiniciando $CONT…"
s=""; for i in $(seq 1 40); do s=$(docker inspect -f '{{.State.Health.Status}}' "$CONT" 2>/dev/null || echo ""); [ "$s" = "healthy" ] && break; sleep 2; done
echo "  estado: $s"
sleep 5
ANON=$(docker exec "$CONT" printenv SUPABASE_ANON_KEY 2>/dev/null || true)
URL="https://planeacion.udes.edu.co/functions/v1/pilo-privacidad"
# Prueba de arranque (no envía correos ni borra nada): sin sesión, «eliminar_mia» responde 401.
c=$(curl -s -o /tmp/pilopriv-resp.txt -m 60 -w '%{http_code}' -X POST "$URL" -H 'Content-Type: application/json' -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -d '{"action":"eliminar_mia","alcance":"cuenta"}' 2>/dev/null || echo 000)
case "$c" in 401) echo "  OK pilo-privacidad sin sesión ($c)";; *) echo "  MAL pilo-privacidad ($c) $(head -c 160 /tmp/pilopriv-resp.txt): mire «docker logs --tail 80 $CONT»";; esac
echo "  Para volver atrás: borre $BASE/pilo-privacidad y reinicie el contenedor. La tabla nueva puede quedarse."
rm -rf "$NUEVO" /tmp/pilopriv-resp.txt
REMOTO

scp "$TMPR" "$SRV:/tmp/pilopriv-remoto.sh"
echo "Ahora sudo (pide la contraseña otra vez)…"
r=0
ssh -t "$SRV" "sudo bash /tmp/pilopriv-remoto.sh $STAMP; r=\$?; rm -f /tmp/pilopriv-remoto.sh; exit \$r" || r=$?
rm -f "$TMPR"
[ "$r" = 0 ] || { echo "NO se completó la instalación: revise el error de arriba."; exit "$r"; }
echo "Listo."
