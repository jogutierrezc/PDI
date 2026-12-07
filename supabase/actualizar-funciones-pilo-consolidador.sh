#!/usr/bin/env bash
# Pilo consolidador · sube SOLO la función de borde nueva (pilo-consolidador) a Supabase (pila exc75yz…).
# No toca la base de datos ni las otras funciones: se apoya en lo que ya está instalado en el servidor
# (pilo-compilador/verificar.ts y pedido.ts, pilo-presentaciones/astra.ts y limite.ts, pilo-work/proveedor.ts).
# Requiere que ya haya corrido supabase/actualizar-funciones-pilo-compilador.sh y Astra encendido en Pilo Work
# (el modelo rápido funciona aunque Astra esté apagado).
#
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»: ssh, scp y sudo):
#   bash supabase/actualizar-funciones-pilo-consolidador.sh              (prueba, sube y verifica)
#   bash supabase/actualizar-funciones-pilo-consolidador.sh --sin-pruebas
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ_PROYECTO="$(cd "$AQUI/.." && pwd)"
TMPR="$(mktemp)"
STAMP="$(date +%Y%m%d-%H%M)"
PRUEBAS=1; [ "${1:-}" = "--sin-pruebas" ] && PRUEBAS=0

for f in functions/pilo-consolidador/index.ts functions/pilo-consolidador/handler.ts functions/pilo-consolidador/nucleo.ts \
         functions/pilo-consolidador/pedido.ts functions/pilo-consolidador/prompt.ts; do
  [ -f "$AQUI/$f" ] || { echo "Falta $AQUI/$f"; exit 1; }
done

if [ "$PRUEBAS" = 1 ]; then
  echo "0/3 Pruebas locales (no se sube nada si fallan)…"
  ( cd "$RAIZ_PROYECTO" && npx vitest run tests/consolidador tests/compilador ) || { echo "Las pruebas fallaron: no se sube nada."; exit 1; }
fi
if command -v deno >/dev/null 2>&1; then
  echo "    deno check…"
  ( cd "$AQUI/functions/pilo-consolidador" && deno check index.ts ) || { echo "deno check falló: no se sube nada."; exit 1; }
fi

echo "1/3 Copiando archivos al servidor (carpeta temporal)…"
ssh "$SRV" "rm -rf /tmp/pilocons-nuevo && mkdir -p /tmp/pilocons-nuevo/pilo-consolidador"
scp "$AQUI"/functions/pilo-consolidador/*.ts "$SRV:/tmp/pilocons-nuevo/pilo-consolidador/"

cat > "$TMPR" <<'REMOTO'
set -euo pipefail
STAMP="$1"
RAIZ=/data/coolify/services/exc75yzkfkbkoglxzpckecjp
BASE=$RAIZ/volumes/functions
RESP=$RAIZ/backups-funciones/$STAMP-consolidador
CONT=supabase-edge-functions-exc75yzkfkbkoglxzpckecjp
NUEVO=/tmp/pilocons-nuevo

echo "2/3 Comprobando requisitos…"
for f in pilo-compilador/verificar.ts pilo-compilador/pedido.ts pilo-presentaciones/astra.ts pilo-presentaciones/limite.ts pilo-work/proveedor.ts; do
  [ -f "$BASE/$f" ] || { echo "FALTA $f en el servidor: corra primero actualizar-funciones-pilo-compilador.sh"; exit 1; }
done
grep -q "export async function leerProveedores" "$BASE/pilo-work/proveedor.ts" || { echo "proveedor.ts del servidor no trae leerProveedores."; exit 1; }

echo "3/3 Instalando pilo-consolidador (respaldo en $RESP)…"
sed -i 's/\r$//' "$NUEVO"/pilo-consolidador/*.ts
mkdir -p "$RESP"
[ -d "$BASE/pilo-consolidador" ] && cp -a "$BASE/pilo-consolidador" "$RESP/pilo-consolidador" || true
mkdir -p "$BASE/pilo-consolidador"
cp "$NUEVO"/pilo-consolidador/*.ts "$BASE/pilo-consolidador/"
chown -R --reference="$BASE/pilo-work" "$BASE/pilo-consolidador"
( cd "$NUEVO/pilo-consolidador" && sha256sum *.ts ) > /tmp/pilocons-hash-o.txt
( cd "$BASE/pilo-consolidador" && sha256sum $(cd "$NUEVO/pilo-consolidador" && ls *.ts) ) > /tmp/pilocons-hash-d.txt
diff -q /tmp/pilocons-hash-o.txt /tmp/pilocons-hash-d.txt >/dev/null && echo "  hashes iguales" || { echo "  LOS HASHES NO COINCIDEN"; exit 1; }
docker restart "$CONT" >/dev/null; echo "  reiniciando $CONT…"
s=""; for i in $(seq 1 40); do s=$(docker inspect -f '{{.State.Health.Status}}' "$CONT" 2>/dev/null || echo ""); [ "$s" = "healthy" ] && break; sleep 2; done
echo "  estado: $s"
sleep 3
rm -f /tmp/pilocons-hash-o.txt /tmp/pilocons-hash-d.txt
rm -rf "$NUEVO"
echo "  Para volver atrás: borre $BASE/pilo-consolidador (o restaure $RESP/pilo-consolidador) y reinicie $CONT."
REMOTO

scp "$TMPR" "$SRV:/tmp/pilocons-remoto.sh"
echo "Ahora sudo (pide la contraseña otra vez)…"
ESTADO=0
ssh -t "$SRV" "sudo bash /tmp/pilocons-remoto.sh $STAMP" || ESTADO=$?
ssh "$SRV" "rm -f /tmp/pilocons-remoto.sh" || true
rm -f "$TMPR"
[ "$ESTADO" = 0 ] || { echo "La instalación falló (código $ESTADO). Revise arriba; el respaldo quedó en el servidor."; exit "$ESTADO"; }

echo "Verificando que responde (hasta 60 s)… (no gasta IA: OPTIONS 204 y POST sin sesión 401)"
URL="https://planeacion.udes.edu.co/functions/v1/pilo-consolidador"
ok_o=0; ok_p=0
for i in $(seq 1 12); do c=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -X OPTIONS "$URL" || true); [ "$c" = "204" ] && { ok_o=1; break; }; sleep 5; done
for i in $(seq 1 12); do c=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -X POST "$URL" -H 'Content-Type: application/json' -d '{}' || true); [ "$c" = "401" ] && { ok_p=1; break; }; sleep 5; done
if [ "$ok_o" = 1 ] && [ "$ok_p" = 1 ]; then echo "Listo: pilo-consolidador instalada y respondiendo."; else echo "MAL (OPTIONS=$ok_o, sin sesión=$ok_p). Use el respaldo."; exit 1; fi
