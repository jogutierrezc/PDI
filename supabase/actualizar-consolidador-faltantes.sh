#!/usr/bin/env bash
# Aplica la 0314 (el consolidador nombra las oficinas sin informe) y muestra, por cada
# vicerrectoría, Internacionalización y Planeación, en qué ciclos tiene informe.
# No cambia tablas ni datos. La web se publica aparte (commit y push).
# Uso, desde la carpeta del proyecto (pide la contraseña de «administrador»):
#   bash supabase/actualizar-consolidador-faltantes.sh
set -euo pipefail
SRV="administrador@planeacion.udes.edu.co"
SQL="$(cd "$(dirname "$0")" && pwd)/migrations/0314_consolidador_oficinas_sin_informe.sql"

TMPR="$(mktemp)"
cat > "$TMPR" <<'REMOTO'
set -euo pipefail
DB=supabase-db-exc75yzkfkbkoglxzpckecjp
psqlq() { docker exec -i "$DB" psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }
psqlsu() { docker exec -i "$DB" psql -U supabase_admin -d postgres -tA -v ON_ERROR_STOP=1 "$@"; }
psqlsu -c "select 1" >/dev/null 2>&1 || psqlsu() { psqlq "$@"; }
[ "$(psqlq -c "select to_regprocedure('public.informe_consolida(uuid)') is not null")" = "t" ] \
  || { echo "Falta la 0311: no se aplica nada."; exit 1; }
DUENO=$(psqlq -c "select pg_get_userbyid(relowner) from pg_class where oid = to_regclass('public.informe_instancias')")
sed -i 's/\r$//' /tmp/0314.sql
{ echo "set role \"$DUENO\";"; cat /tmp/0314.sql; } | psqlsu -1 >/dev/null
echo "Listo: 0314 aplicada."
echo "--- oficina | tipo | año | plantilla | estado"
psqlq -F ' | ' <<'SQL'
select u.name, u.kind, coalesce(c.anio::text, 'sin informe'), coalesce(i.plantilla, ''), coalesce(i.estado, '')
  from public.units u
  left join public.informe_instancias i on i.unit_id = u.id
  left join public.informe_ciclos c on c.id = i.ciclo_id
 where u.kind::text not in ('programa', 'facultad')
   and (u.kind::text = 'vicerrectoria' or u.name ilike 'vicerrector%'
        or u.name ilike '%internacional%' or u.name ilike '%planeaci%')
 order by u.name, c.anio desc;
SQL
rm -f /tmp/0314.sql
REMOTO

scp "$SQL" "$SRV:/tmp/0314.sql"
scp "$TMPR" "$SRV:/tmp/faltantes-remoto.sh"
rm -f "$TMPR"
ssh -t "$SRV" "sudo bash /tmp/faltantes-remoto.sh; e=\$?; rm -f /tmp/faltantes-remoto.sh; exit \$e"
