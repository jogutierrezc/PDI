#!/usr/bin/env bash
# Por qué no aparece el consolidador de la Rectoría. SOLO LEE: no cambia nada.
# Uso, en la Terminal, desde la carpeta del proyecto (pide la contraseña de «administrador»):
#   bash supabase/diagnostico-consolidador.sh
set -euo pipefail
SRV="administrador@planeacion.udes.edu.co"

TMP="$(mktemp)"
cat > "$TMP" <<'SQL'
\echo '--- 1. ¿Está aplicada la 0311?'
select case when to_regprocedure('public.informe_consolida(uuid)') is null then 'NO' else 'sí' end;
\echo '--- 2. Informes abiertos de rectorías (año | unidad | campus | plantilla | estado | personas en la unidad)'
select c.anio, u.name, coalesce(cp.name, 'sin campus'), i.plantilla, i.estado,
       (select count(*) from public.unit_members m where m.unit_id = u.id)
  from public.informe_instancias i
  join public.informe_ciclos c on c.id = i.ciclo_id
  join public.units u on u.id = i.unit_id
  left join public.campuses cp on cp.id = u.campus_id
 where (u.name ilike '%rector%' and u.name not ilike '%vicerrector%') or i.plantilla in ('C', 'D')
 order by c.anio desc, u.name;
\echo '--- 3. Ciclos (año | estado)'
select anio, estado from public.informe_ciclos order by anio desc;
SQL
scp -q "$TMP" "$SRV:/tmp/diag-consolidador.sql"
rm -f "$TMP"
ssh -t "$SRV" "sudo docker exec -i supabase-db-exc75yzkfkbkoglxzpckecjp psql -U postgres -d postgres -tA -F ' | ' < /tmp/diag-consolidador.sql; rm -f /tmp/diag-consolidador.sql"
