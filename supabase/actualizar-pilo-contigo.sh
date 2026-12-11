#!/usr/bin/env bash
# Pilo contigo (0313) en producción (pila exc75yz…):
#   - migración 0313: vínculos acudiente–estudiante y sus sesiones;
#   - función de borde NUEVA `pilo-contigo`. Envía los correos con la función `correos`.
#   El estado académico lo pide a Aluna: antes, en ~/Documents/roomy,
#   `bash supabase/subir-pilo-puente.sh` (pone la migración 00082 y la función pilo-puente),
#   y el contenedor de funciones de PDI necesita ALUNA_PUENTE_URL y PILO_PUENTE_SECRET.
#   La web (/pilo-contigo) se publica aparte, con el resto del portal.
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»: ssh, scp y sudo):
#   bash supabase/actualizar-pilo-contigo.sh
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
TMPR="$(mktemp)"
trap 'rm -f "$TMPR"' EXIT
STAMP="$(date +%Y%m%d-%H%M)"
SQL="$AQUI/migrations/0313_pilo_contigo.sql"

for f in "$SQL" "$AQUI/functions/pilo-contigo/index.ts" "$AQUI/functions/pilo-contigo/logica.ts"; do
  [ -f "$f" ] || { echo "Falta $f"; exit 1; }
done

echo "1/2 Copiando al servidor (carpeta temporal)…"
ssh "$SRV" "rm -rf /tmp/pilocontigo-nuevo && mkdir -p /tmp/pilocontigo-nuevo/pilo-contigo"
scp "$AQUI"/functions/pilo-contigo/*.ts "$SRV:/tmp/pilocontigo-nuevo/pilo-contigo/"
scp "$SQL" "$SRV:/tmp/pilocontigo-nuevo/0313.sql"

cat > "$TMPR" <<'REMOTO'
set -euo pipefail
STAMP="$1"
RAIZ=/data/coolify/services/exc75yzkfkbkoglxzpckecjp
BASE=$RAIZ/volumes/functions
RESP=$RAIZ/backups-funciones/$STAMP
CONT=supabase-edge-functions-exc75yzkfkbkoglxzpckecjp
DB=supabase-db-exc75yzkfkbkoglxzpckecjp
NUEVO=/tmp/pilocontigo-nuevo
psqlq() { docker exec -i "$DB" psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }

[ "$(psqlq -c "select to_regclass('public.correo_codigos') is not null")" = "t" ] \
  || { echo "FALTA la migración 0175 (códigos por correo): no se instala nada."; exit 1; }
[ -d "$BASE/correos" ] || { echo "FALTA la función correos: no se instala nada."; exit 1; }

echo "2/2 Aplicando 0313 e instalando pilo-contigo…"
# Si las tablas ya existen (creadas desde el editor SQL), la migración la aplica su dueño.
DUENO=$(psqlq -c "select tableowner from pg_tables where schemaname='public' and tablename='pilo_contigo_vinculos'")
[ -n "$DUENO" ] && echo "  las tablas ya existen; dueño: $DUENO"
docker exec -i "$DB" psql -U "${DUENO:-postgres}" -d postgres -v ON_ERROR_STOP=1 < "$NUEVO/0313.sql" >/dev/null
echo "  migración aplicada"
sed -i 's/\r$//' "$NUEVO"/pilo-contigo/*.ts
mkdir -p "$RESP"
[ -d "$BASE/pilo-contigo" ] && cp -a "$BASE/pilo-contigo" "$RESP/pilo-contigo" || true
mkdir -p "$BASE/pilo-contigo"
cp "$NUEVO"/pilo-contigo/*.ts "$BASE/pilo-contigo/"
chown -R --reference="$BASE/correos" "$BASE/pilo-contigo"
docker restart "$CONT" >/dev/null; echo "  reiniciando $CONT…"
s=""; for i in $(seq 1 40); do s=$(docker inspect -f '{{.State.Health.Status}}' "$CONT" 2>/dev/null || echo ""); [ "$s" = "healthy" ] && break; sleep 2; done
echo "  estado: $s"
sleep 5
ANON=$(docker exec "$CONT" printenv SUPABASE_ANON_KEY 2>/dev/null || true)
URL="https://planeacion.udes.edu.co/functions/v1/pilo-contigo"
# Prueba de arranque (no envía correos ni escribe nada): sin sesión, «mias» responde 401.
c=$(curl -s -o /tmp/pilocontigo-resp.txt -m 60 -w '%{http_code}' -X POST "$URL" -H 'Content-Type: application/json' -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -d '{"action":"mias"}' 2>/dev/null || echo 000)
mal=0
case "$c" in 401) echo "  OK pilo-contigo sin sesión ($c)";; *) echo "  MAL pilo-contigo ($c) $(head -c 160 /tmp/pilocontigo-resp.txt): mire «docker logs --tail 80 $CONT»"; mal=1;; esac
for v in ALUNA_PUENTE_URL PILO_PUENTE_SECRET; do
  if [ -n "$(docker exec "$CONT" printenv "$v" 2>/dev/null || true)" ]; then echo "  OK $v está puesta"
  else echo "  AVISO: falta $v. Se puede pedir y aprobar, pero el acudiente no verá el estado."; fi
done
echo "  Para volver atrás: borre $BASE/pilo-contigo y reinicie el contenedor. Las tablas nuevas pueden quedarse."
rm -rf "$NUEVO" /tmp/pilocontigo-resp.txt
exit $mal
REMOTO

scp "$TMPR" "$SRV:/tmp/pilocontigo-remoto.sh"
echo "Ahora sudo (pide la contraseña otra vez)…"
r=0
ssh -t "$SRV" "sudo bash /tmp/pilocontigo-remoto.sh $STAMP; r=\$?; rm -f /tmp/pilocontigo-remoto.sh; exit \$r" || r=$?
[ "$r" = 0 ] || { echo "NO se completó la instalación: revise el error de arriba."; exit "$r"; }
echo "Listo."
