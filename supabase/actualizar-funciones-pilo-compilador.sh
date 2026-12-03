#!/usr/bin/env bash
# Pilo compilador · sube SOLO las funciones de borde a Supabase (pila exc75yz…). No toca la base de datos.
#
# Qué instala (con respaldo previo de lo que había y un reinicio del contenedor de funciones):
#   - pilo-compilador   : análisis archivo por archivo (fase «archivo») y redacción final (fase «final»),
#                         detector de razonamiento en bucle con un reintento corto, sin tope de razonamiento.
#   - pilo-presentaciones: se copia completo porque comparte astra.ts y limite.ts (astra.ts trae el detector de bucle).
#   - pilo-work/proveedor.ts: lo importa el compilador (destinoAstra, leerConfig).
# Requiere que la migración 0293 ya esté aplicada (si no: bash supabase/actualizar-pilo-compilador.sh) y Astra
# encendido en Pilo Work. La web (pantalla con la animación de Pilo y el análisis por archivo) se despliega
# desde git con Coolify: haga commit y push DESPUÉS de este script, porque la web nueva manda la fase «archivo»
# que solo entienden las funciones nuevas.
#
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»: ssh, scp y sudo):
#   bash supabase/actualizar-funciones-pilo-compilador.sh              (verifica, sube y prueba)
#   bash supabase/actualizar-funciones-pilo-compilador.sh --sin-pruebas (omite las pruebas locales)
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ_PROYECTO="$(cd "$AQUI/.." && pwd)"
TMPR="$(mktemp)"
STAMP="$(date +%Y%m%d-%H%M)"
PRUEBAS=1; [ "${1:-}" = "--sin-pruebas" ] && PRUEBAS=0

ARCHIVOS=(
  functions/pilo-compilador/index.ts functions/pilo-compilador/handler.ts functions/pilo-compilador/nucleo.ts
  functions/pilo-compilador/pedido.ts functions/pilo-compilador/prompt.ts functions/pilo-compilador/verificar.ts
  functions/pilo-presentaciones/index.ts functions/pilo-presentaciones/astra.ts functions/pilo-presentaciones/limite.ts
  functions/pilo-work/proveedor.ts
)
for f in "${ARCHIVOS[@]}"; do
  [ -f "$AQUI/$f" ] || { echo "Falta $AQUI/$f"; exit 1; }
done

if [ "$PRUEBAS" = 1 ]; then
  echo "0/3 Pruebas locales del compilador (no se sube nada si fallan)…"
  ( cd "$RAIZ_PROYECTO" && npx vitest run tests/compilador tests/presentaciones ) || { echo "Las pruebas fallaron: no se sube nada."; exit 1; }
fi
if command -v deno >/dev/null 2>&1; then
  echo "    deno check de las funciones…"
  ( cd "$AQUI/functions/pilo-compilador" && deno check index.ts ) || { echo "deno check falló: no se sube nada."; exit 1; }
fi

echo "1/3 Copiando archivos al servidor (carpeta temporal)…"
ssh "$SRV" "rm -rf /tmp/pilocomp-nuevo && mkdir -p /tmp/pilocomp-nuevo/pilo-compilador /tmp/pilocomp-nuevo/pilo-presentaciones /tmp/pilocomp-nuevo/pilo-work"
scp "$AQUI"/functions/pilo-compilador/*.ts "$SRV:/tmp/pilocomp-nuevo/pilo-compilador/"
scp "$AQUI"/functions/pilo-presentaciones/*.ts "$SRV:/tmp/pilocomp-nuevo/pilo-presentaciones/"
scp "$AQUI/functions/pilo-work/proveedor.ts" "$SRV:/tmp/pilocomp-nuevo/pilo-work/"

cat > "$TMPR" <<'REMOTO'
set -euo pipefail
STAMP="$1"
RAIZ=/data/coolify/services/exc75yzkfkbkoglxzpckecjp
BASE=$RAIZ/volumes/functions
RESP=$RAIZ/backups-funciones/$STAMP
CONT=supabase-edge-functions-exc75yzkfkbkoglxzpckecjp
DB=supabase-db-exc75yzkfkbkoglxzpckecjp
NUEVO=/tmp/pilocomp-nuevo
psqlq() { docker exec -i "$DB" psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }

echo "2/3 Comprobando requisitos…"
[ "$(psqlq -c "select to_regclass('public.informe_compilacion') is not null")" = "t" ] \
  || { echo "Falta la migración 0293 (tablas informe_compilacion). Aplíquela primero: bash supabase/actualizar-pilo-compilador.sh --solo-sql"; exit 1; }
echo "  Astra encendido en Pilo Work (debe ser t): $(psqlq -c "select coalesce(astra_habilitado, false) from public.pw_config where id = 1" 2>/dev/null || echo 'sin leer')"
[ -f "$BASE/pilo-work/proveedor.ts" ] || { echo "FALTA pilo-work/proveedor.ts en el servidor (Pilo Work): instale primero pilo-work."; exit 1; }
grep -q "export async function destinoAstra" "$NUEVO/pilo-work/proveedor.ts" || { echo "El proveedor.ts nuevo no trae destinoAstra: no se instala."; exit 1; }
grep -q "export function enBucle" "$NUEVO/pilo-presentaciones/astra.ts" || { echo "El astra.ts nuevo no trae el detector de bucle: no se instala."; exit 1; }

echo "3/3 Instalando funciones (respaldo en $RESP)…"
sed -i 's/\r$//' "$NUEVO"/pilo-compilador/*.ts "$NUEVO"/pilo-presentaciones/*.ts "$NUEVO"/pilo-work/*.ts
mkdir -p "$RESP"
cp -a "$BASE/pilo-work" "$RESP/pilo-work"
[ -d "$BASE/pilo-presentaciones" ] && cp -a "$BASE/pilo-presentaciones" "$RESP/pilo-presentaciones" || true
[ -d "$BASE/pilo-compilador" ] && cp -a "$BASE/pilo-compilador" "$RESP/pilo-compilador" || true
mkdir -p "$BASE/pilo-compilador" "$BASE/pilo-presentaciones"
cp "$NUEVO"/pilo-compilador/*.ts "$BASE/pilo-compilador/"
cp "$NUEVO"/pilo-presentaciones/*.ts "$BASE/pilo-presentaciones/"
cp "$NUEVO"/pilo-work/proveedor.ts "$BASE/pilo-work/"
chown -R --reference="$BASE/pilo-work" "$BASE/pilo-compilador" "$BASE/pilo-presentaciones" "$BASE/pilo-work/proveedor.ts"
for c in pilo-compilador pilo-presentaciones pilo-work; do
  ( cd "$NUEVO/$c" && sha256sum *.ts ) > /tmp/pilocomp-hash-o.txt
  ( cd "$BASE/$c" && sha256sum $(cd "$NUEVO/$c" && ls *.ts) ) > /tmp/pilocomp-hash-d.txt
  diff -q /tmp/pilocomp-hash-o.txt /tmp/pilocomp-hash-d.txt >/dev/null && echo "  hashes iguales ($c)" || { echo "  LOS HASHES NO COINCIDEN ($c)"; exit 1; }
done
docker restart "$CONT" >/dev/null; echo "  reiniciando $CONT…"
s=""; for i in $(seq 1 40); do s=$(docker inspect -f '{{.State.Health.Status}}' "$CONT" 2>/dev/null || echo ""); [ "$s" = "healthy" ] && break; sleep 2; done
echo "  estado: $s"
sleep 3
rm -f /tmp/pilocomp-hash-o.txt /tmp/pilocomp-hash-d.txt
rm -rf "$NUEVO"
echo "  Para volver atrás: copie $RESP/pilo-presentaciones y $RESP/pilo-work sobre $BASE, restaure $RESP/pilo-compilador y reinicie $CONT."
REMOTO

scp "$TMPR" "$SRV:/tmp/pilocomp-remoto.sh"
echo "Ahora sudo (pide la contraseña otra vez)…"
ESTADO=0
ssh -t "$SRV" "sudo bash /tmp/pilocomp-remoto.sh $STAMP" || ESTADO=$?
ssh "$SRV" "rm -f /tmp/pilocomp-remoto.sh" || true
rm -f "$TMPR"
[ "$ESTADO" = 0 ] || { echo "La instalación en el servidor falló (código $ESTADO). Revise los mensajes de arriba; el respaldo quedó en el servidor."; exit "$ESTADO"; }

# Prueba de arranque DESDE ESTE EQUIPO (el servidor no siempre alcanza su propia dirección pública), con reintentos:
# el contenedor tarda unos segundos en atender tras reiniciarse. No gasta Astra: OPTIONS responde 204 y un POST sin sesión, 401.
echo "Verificando que las funciones responden (hasta 60 s)…"
FALLO=0
for fn in pilo-compilador pilo-presentaciones; do
  URL="https://planeacion.udes.edu.co/functions/v1/$fn"
  ok_o=0; ok_p=0
  for i in $(seq 1 12); do
    c=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -X OPTIONS "$URL" || true)
    [ "$c" = "204" ] && { ok_o=1; break; }
    sleep 5
  done
  for i in $(seq 1 12); do
    c=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -X POST "$URL" -H 'Content-Type: application/json' -d '{}' || true)
    [ "$c" = "401" ] && { ok_p=1; break; }
    sleep 5
  done
  if [ "$ok_o" = 1 ] && [ "$ok_p" = 1 ]; then echo "  OK $fn (OPTIONS 204, sin sesión 401)"; else echo "  MAL $fn (OPTIONS=$ok_o, sin sesión=$ok_p)"; FALLO=1; fi
done
[ "$FALLO" = 0 ] || { echo "Alguna función no responde. Para volver atrás use el respaldo que imprimió el servidor."; exit 1; }
echo "Listo. Funciones instaladas y respondiendo. Ahora haga commit y push para que Coolify publique la web (pantalla con Pilo animado y análisis por archivo)."
