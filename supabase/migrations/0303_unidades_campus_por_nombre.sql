-- =============================================================================
-- PDI · 0303 · Unidades por campus que quedaron sin campus
--
-- Requiere 0017 (campuses) y 0297 (units.campus_id). Idempotente.
--
-- La Vicerrectoría Académica de Cúcuta y la de Valledupar son unidades distintas (0297),
-- pero si se crearon sin elegir el campus quedaron con units.campus_id vacío, y entonces
-- sus informes se leen como de toda la UDES (0302 no tiene sede que aplicar).
--
-- Aquí se asigna el campus a las unidades que no son programas y cuyo nombre o código
-- dice el campus (una sola coincidencia: si nombran dos campus no se toca). Las que
-- queden sin campus se avisan. No cambia unidades que ya tienen campus.
-- =============================================================================

-- 0. Sin la 0297 no hay dónde guardar el campus de la unidad: se dice y se detiene.
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'units' and column_name = 'campus_id') then
    raise exception 'Falta aplicar primero la migración 0297 (units.campus_id).' using errcode = '42703';
  end if;
end $$;

-- 1. Un campus sin slug no se puede pedir en las cifras: se le pone el nombre en minúsculas y sin tildes.
update public.campuses c
   set slug = regexp_replace(translate(lower(trim(c.name)), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]+', '-', 'g')
 where coalesce(trim(c.slug), '') = '';

-- 2. Cada unidad sin campus, con el campus que dice su nombre.
with norm as (
  select u.id,
         translate(lower(u.name || ' ' || coalesce(u.code, '')), 'áéíóúü', 'aeiouu') as t
    from public.units u
   where u.campus_id is null and u.kind <> 'programa'
), cand as (
  select n.id, c.id as campus_id,
         count(*) over (partition by n.id) as coincidencias
    from norm n
    join public.campuses c
      on n.t like '%' || translate(lower(c.name), 'áéíóúü', 'aeiouu') || '%'
)
update public.units u
   set campus_id = cand.campus_id
  from cand
 where cand.id = u.id and cand.coincidencias = 1;

-- 3. Sin pista en el nombre: el campus que comparten todas las personas de la unidad en «Dónde trabaja»
--    (unit_members.campus_id), si es uno solo.
update public.units u
   set campus_id = x.campus_id
  from (
    select m.unit_id, (array_agg(distinct m.campus_id))[1] as campus_id
      from public.unit_members m
     where m.campus_id is not null
     group by m.unit_id
    having count(distinct m.campus_id) = 1
  ) x
 where x.unit_id = u.id and u.campus_id is null and u.kind <> 'programa';

-- 4. Aún sin campus: el de la unidad de la que depende (la Vicerrectoría Académica de Cúcuta sube a la
--    Rectoría de Cúcuta). Se repite para que baje por el organigrama.
do $$
declare
  n int;
begin
  loop
    update public.units u
       set campus_id = p.campus_id
      from public.units p
     where p.id = coalesce(u.reports_to, u.parent_id)
       and p.campus_id is not null
       and u.campus_id is null and u.kind <> 'programa'
       and translate(lower(u.name), 'áéíóúü', 'aeiouu') ~ '(vicerrector|rector|oficina)';
    get diagnostics n = row_count;
    exit when n = 0;
  end loop;
end $$;

do $$
declare
  r record;
  n int := 0;
begin
  for r in
    select u.name, u.code
      from public.units u
     where u.campus_id is null and u.kind <> 'programa'
       and translate(lower(u.name), 'áéíóúü', 'aeiouu') ~ 'vicerrector[a-z]* academic'
  loop
    n := n + 1;
    raise notice 'Sin campus: «%» (%). Elíjalo en la ficha de la unidad (Estructura institucional).', r.name, r.code;
  end loop;
  if n = 0 then
    raise notice 'Todas las Vicerrectorías Académicas tienen campus.';
  end if;
end $$;

notify pgrst, 'reload schema';
