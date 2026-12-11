#!/usr/bin/env bash
# Compiladores de informes con Pilo en esta Mac. Hace tres cosas:
#   1. Arma el proceso (trabajador-pilo/) y lo copia a ~/.pilo-trabajador.
#   2. En el servidor: aplica las migraciones 0310 y 0311 y registra la huella del secreto de esta Mac.
#   3. Lo deja corriendo siempre (launchd). Registro: ~/.pilo-trabajador/trabajador.log
# No toca el puente, Caddy ni los modelos de Ollama. Se puede repetir.
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»: scp, ssh y sudo):
#   bash supabase/instalar-compilador-en-mac.sh
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
URL="https://planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(dirname "$AQUI")"
SQL="$AQUI/migrations/0310_pilo_tareas.sql"
SQL2="$AQUI/migrations/0311_consolidador_solo_rectoria.sql"
DIR="$HOME/.pilo-trabajador"
ETIQUETA="co.edu.udes.pilo-trabajador"
PLIST="$HOME/Library/LaunchAgents/$ETIQUETA.plist"
NODE="$(command -v node)" || { echo "Falta node."; exit 1; }
[ -f "$SQL" ] && [ -f "$SQL2" ] || { echo "Faltan las migraciones 0310 o 0311."; exit 1; }
ollama show pilo-astra:1.0 >/dev/null 2>&1 || { echo "No encuentro el modelo pilo-astra:1.0 en Ollama."; exit 1; }

mkdir -p "$DIR" && chmod 700 "$DIR"
"$RAIZ/node_modules/.bin/esbuild" "$RAIZ/trabajador-pilo/principal.ts" --bundle --platform=node --format=esm --outfile="$DIR/trabajador.mjs" --log-level=warning
[ -s "$DIR/secreto" ] || openssl rand -hex 32 > "$DIR/secreto"
chmod 600 "$DIR/secreto"

# El servidor no envía el certificado intermedio (GoDaddy G2): el navegador lo completa solo, Node no.
# Se descarga y solo se usa si lo firma una autoridad que esta Mac ya reconoce.
RAICES="$(mktemp)"
security find-certificate -a -p /System/Library/Keychains/SystemRootCertificates.keychain > "$RAICES"
curl -sS -m 30 -o "$DIR/intermedio.der" http://certificates.godaddy.com/repository/gdig2.crt
openssl x509 -inform der -in "$DIR/intermedio.der" -out "$DIR/intermedio.pem" 2>/dev/null || openssl x509 -in "$DIR/intermedio.der" -out "$DIR/intermedio.pem"
openssl verify -CAfile "$RAICES" "$DIR/intermedio.pem" >/dev/null || { echo "El certificado intermedio no es válido: no se instala."; exit 1; }
rm -f "$RAICES" "$DIR/intermedio.der"
HUELLA="$(tr -d '\n' < "$DIR/secreto" | shasum -a 256 | cut -d' ' -f1)"

TMPR="$(mktemp)"
cat > "$TMPR" <<'REMOTO'
set -euo pipefail
HUELLA="$1"
DB=supabase-db-exc75yzkfkbkoglxzpckecjp
FN=supabase-edge-functions-exc75yzkfkbkoglxzpckecjp
psqlq() { docker exec -i "$DB" psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }
psqlsu() { docker exec -i "$DB" psql -U supabase_admin -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }
psqlsu -c "select 1" >/dev/null 2>&1 || psqlsu() { psqlq "$@"; }

[ "$(psqlq -c "select to_regprocedure('public.informe_instancia_visible(uuid)') is not null")" = "t" ] \
  || { echo "Falta informe_instancia_visible (0169): no se aplica nada."; exit 1; }
DUENO=$(psqlq -c "select pg_get_userbyid(relowner) from pg_class where oid = to_regclass('public.informe_instancias')")
sed -i 's/\r$//' /tmp/0310.sql /tmp/0311.sql
{ echo "set role \"$DUENO\";"; cat /tmp/0310.sql /tmp/0311.sql; } | psqlsu -1 >/dev/null
echo "insert into public.pilo_trabajador (id, secreto_hash) values (1, '$HUELLA') on conflict (id) do update set secreto_hash = excluded.secreto_hash;" | psqlsu >/dev/null
echo "Listo: 0310 y 0311 aplicadas y esta Mac registrada."
# La clave pública (la misma que usa la web) para que la Mac pueda hablar con la base.
docker exec "$FN" printenv SUPABASE_ANON_KEY > /tmp/pilo-anon.txt
chmod 644 /tmp/pilo-anon.txt
rm -f /tmp/0310.sql /tmp/0311.sql
REMOTO

scp "$SQL" "$SRV:/tmp/0310.sql"
scp "$SQL2" "$SRV:/tmp/0311.sql"
scp "$TMPR" "$SRV:/tmp/pilo-tareas-remoto.sh"
rm -f "$TMPR"
ssh -t "$SRV" "sudo bash /tmp/pilo-tareas-remoto.sh $HUELLA; e=\$?; rm -f /tmp/pilo-tareas-remoto.sh; exit \$e"
scp "$SRV:/tmp/pilo-anon.txt" "$DIR/anon"

URL="$URL" DIR="$DIR" "$NODE" -e '
const fs = require("fs"), d = process.env.DIR;
const leer = (f) => fs.readFileSync(`${d}/${f}`, "utf8").trim();
fs.writeFileSync(`${d}/config.json`, JSON.stringify({ url: process.env.URL, anonKey: leer("anon"), secreto: leer("secreto") }, null, 2), { mode: 0o600 });
'
rm -f "$DIR/anon"

cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$ETIQUETA</string>
  <key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-i</string><string>$NODE</string><string>$DIR/trabajador.mjs</string></array>
  <key>EnvironmentVariables</key><dict><key>NODE_EXTRA_CA_CERTS</key><string>$DIR/intermedio.pem</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$DIR/trabajador.log</string>
  <key>StandardErrorPath</key><string>$DIR/trabajador.log</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/$ETIQUETA" 2>/dev/null || true
: > "$DIR/trabajador.log"
launchctl bootstrap "gui/$(id -u)" "$PLIST"
sleep 8
echo "--- registro del proceso:"
tail -5 "$DIR/trabajador.log"
echo "Si no aparece ningún «Error», Pilo ya está atendiendo desde esta Mac. Falta publicar la web (commit y push)."
