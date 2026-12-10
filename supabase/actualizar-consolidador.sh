#!/usr/bin/env bash
# Consolidador de las rectorías en producción (pila exc75yz…): aplica la migración 0309
# (dos funciones de lectura; no cambia tablas ni datos). La función de borde pilo-consolidador
# se instala aparte con actualizar-funciones-pilo-consolidador.sh. La web se despliega desde
# git (Coolify): haga commit y push DESPUÉS de este script.
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»: scp, ssh y sudo):
#   bash supabase/actualizar-consolidador.sh
set -euo pipefail

SRV="administrador@planeacion.udes.edu.co"
AQUI="$(cd "$(dirname "$0")" && pwd)"
SQL="$AQUI/migrations/0309_consolidador_rectorias.sql"
TMPR="$(mktemp)"
[ -f "$SQL" ] || { echo "Falta $SQL"; exit 1; }

cat > "$TMPR" <<'REMOTO'
set -euo pipefail
DB=supabase-db-exc75yzkfkbkoglxzpckecjp
psqlq() { docker exec -i "$DB" psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }
psqlsu() { docker exec -i "$DB" psql -U supabase_admin -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }
psqlsu -c "select 1" >/dev/null 2>&1 || psqlsu() { psqlq "$@"; }

[ "$(psqlq -c "select to_regprocedure('public.informe_can_view(uuid)') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'units' and column_name = 'campus_id')")" = "t" ] \
  || { echo "Faltan informe_can_view (0192) o units.campus_id (0297): no se aplica nada."; exit 1; }
DUENO=$(psqlq -c "select pg_get_userbyid(relowner) from pg_class where oid = to_regclass('public.informe_instancias')")
sed -i 's/\r$//' /tmp/0309.sql
{ echo "set role \"$DUENO\";"; cat /tmp/0309.sql; } | psqlsu -1
[ "$(psqlq -c "select to_regprocedure('public.informe_consolidadores(uuid)') is not null and to_regprocedure('public.informe_consolidador_fuentes(uuid)') is not null")" = "t" ] \
  || { echo "La migración 0309 no quedó aplicada: revise los mensajes de arriba."; exit 1; }
echo "Listo: 0309 aplicada."
rm -f /tmp/0309.sql
REMOTO

scp "$SQL" "$SRV:/tmp/0309.sql"
scp "$TMPR" "$SRV:/tmp/consolidador-remoto.sh"
rm -f "$TMPR"
ssh -t "$SRV" "sudo bash /tmp/consolidador-remoto.sh; e=\$?; rm -f /tmp/consolidador-remoto.sh; exit \$e"
