#!/usr/bin/env bash
# Instala SOLO la función de borde `pilo-informes` en producción (pila exc75yz…): la redacción de borradores de
# informes de gestión. Cambio: lee mejor la respuesta de proveedores «compatibles» (contenido en partes o razonamiento)
# y deja en el registro por qué una respuesta vino vacía. No toca la base ni otras funciones.
# Respaldo fuera de la carpeta de funciones, un reinicio del contenedor y prueba de arranque.
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador» varias veces: ssh, scp y sudo):
#   bash supabase/actualizar-funciones-pilo-informes.sh
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
TMPR="$(mktemp)"
STAMP="$(date +%Y%m%d-%H%M)"

echo "1/2 Copiando la función al servidor (carpeta temporal)…"
ssh "$SRV" "rm -rf /tmp/pinf-nuevo && mkdir -p /tmp/pinf-nuevo/pilo-informes"
scp "$AQUI"/functions/pilo-informes/*.ts "$SRV:/tmp/pinf-nuevo/pilo-informes/"

cat > "$TMPR" <<'REMOTO'
set -euo pipefail
STAMP="$1"
RAIZ=/data/coolify/services/exc75yzkfkbkoglxzpckecjp
BASE=$RAIZ/volumes/functions
RESP=$RAIZ/backups-funciones/$STAMP
CONT=supabase-edge-functions-exc75yzkfkbkoglxzpckecjp
NUEVO=/tmp/pinf-nuevo

echo "2/2 Instalando pilo-informes (respaldo en $RESP)…"
[ -f "$BASE/pilo-rankingsod/proveedor.ts" ] && [ -f "$BASE/noticias-pilo/logica.ts" ] && [ -f "$BASE/pilo-presentaciones/astra.ts" ] || { echo "FALTAN pilo-rankingsod, noticias-pilo o pilo-presentaciones (astra.ts) en el servidor: no se instala."; exit 1; }
mkdir -p "$RESP"
sed -i 's/\r$//' "$NUEVO"/pilo-informes/*.ts
cp -a "$BASE/pilo-informes" "$RESP/pilo-informes"
cp "$NUEVO"/pilo-informes/*.ts "$BASE/pilo-informes/"
chown -R --reference="$RESP/pilo-informes" "$BASE/pilo-informes"
( cd "$NUEVO/pilo-informes" && sha256sum *.ts ) > /tmp/pinf-hash-o.txt
( cd "$BASE/pilo-informes" && sha256sum $(cd "$NUEVO/pilo-informes" && ls *.ts) ) > /tmp/pinf-hash-d.txt
diff -q /tmp/pinf-hash-o.txt /tmp/pinf-hash-d.txt >/dev/null && echo "  hashes iguales" || { echo "  LOS HASHES NO COINCIDEN"; exit 1; }
docker restart "$CONT" >/dev/null; echo "  reiniciando $CONT…"
s=""; for i in $(seq 1 40); do s=$(docker inspect -f '{{.State.Health.Status}}' "$CONT" 2>/dev/null || echo ""); [ "$s" = "healthy" ] && break; sleep 2; done
echo "  estado: $s"
sleep 3
ANON=$(docker exec "$CONT" printenv SUPABASE_ANON_KEY 2>/dev/null || true)
c=$(curl -s -o /tmp/pinf-resp.txt -m 30 -w '%{http_code}' -X POST "https://planeacion.udes.edu.co/functions/v1/pilo-informes" -H 'Content-Type: application/json' -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -d '{"action":"estado"}' 2>/dev/null || echo 000)
case "$c" in 400|401|403) echo "  OK pilo-informes ($c) $(head -c 90 /tmp/pinf-resp.txt)";; *) echo "  MAL pilo-informes ($c) $(head -c 160 /tmp/pinf-resp.txt)";; esac
rm -f /tmp/pinf-hash-o.txt /tmp/pinf-hash-d.txt /tmp/pinf-resp.txt
echo "  Para volver atrás: copie $RESP/pilo-informes sobre $BASE/pilo-informes y reinicie el contenedor."
rm -rf "$NUEVO"
REMOTO

scp "$TMPR" "$SRV:/tmp/pinf-remoto.sh"
echo "Ahora sudo (pide la contraseña otra vez)…"
ssh -t "$SRV" "sudo bash /tmp/pinf-remoto.sh $STAMP; rm -f /tmp/pinf-remoto.sh"
rm -f "$TMPR"
echo "Listo. Pida de nuevo el borrador en Informes. Si falla, mire el registro: docker logs --tail 50 supabase-edge-functions-exc75yzkfkbkoglxzpckecjp 2>&1 | grep pilo-informes"
