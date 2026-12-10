-- =============================================================================
-- PDI · 0309 · Consolidador de las rectorías
--
-- Requiere 0153 (informes), 0192 (informe_can_view), 0281 y 0297 (units.campus_id).
-- Idempotente. No cambia tablas ni políticas: agrega dos funciones de lectura.
--
-- Quién alimenta a quién:
--   · Rectoría de campus (plantilla C): los informes de programas, facultades y oficinas
--     que le entregan (destino) o que son de su campus.
--   · Rectoría General (plantilla D): los informes de las rectorías de campus
--     (plantilla C). El de Bucaramanga entra como su sede.
--   Las vicerrectorías no son fuente de ninguna de las dos.
--
-- Quien consolida ve el contenido SOLO de lo aprobado; de lo demás, nombre y estado.
-- =============================================================================

-- 1. Los informes de rectoría que la persona puede consolidar en un ciclo.
create or replace function public.informe_consolidadores(p_ciclo uuid)
returns table (instancia_id uuid, unit_id uuid, unit_nombre text, plantilla text, estado text)
language sql
stable
security definer
set search_path = public
as $$
  select i.id, i.unit_id, u.name::text, i.plantilla, i.estado
    from public.informe_instancias i
    join public.units u on u.id = i.unit_id
   where i.ciclo_id = p_ciclo
     and i.plantilla in ('C', 'D')
     and (public.informe_gestiona() or public.informe_can_view(i.unit_id))
   order by i.plantilla desc, u.name;
$$;

-- 2. Las fuentes de un informe de rectoría.
create or replace function public.informe_consolidador_fuentes(p_instancia uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inst     record;
  v_nivel  text;
  v_fuentes jsonb;
begin
  select i.id, i.unit_id, i.ciclo_id, i.plantilla, u.name::text as nombre, u.campus_id
    into inst
    from public.informe_instancias i
    join public.units u on u.id = i.unit_id
   where i.id = p_instancia;

  if inst.id is null
     or not (public.informe_gestiona() or public.informe_can_view(inst.unit_id)) then
    raise exception 'Sin permiso para ver el consolidado' using errcode = '42501';
  end if;
  if inst.plantilla not in ('C', 'D') then
    raise exception 'Solo los informes de rectoría (plantillas C y D) consolidan' using errcode = '22023';
  end if;
  v_nivel := case inst.plantilla when 'C' then 'campus' else 'general' end;

  select coalesce(jsonb_agg(f.fila order by f.nombre), '[]'::jsonb)
    into v_fuentes
    from (
      select u.name::text as nombre,
             jsonb_build_object(
               'instancia_id', h.id,
               'unit_id', h.unit_id,
               'nombre', u.name,
               'tipo', case
                         when v_nivel = 'general' then
                           case when cp.slug = 'bucaramanga' or u.name ilike '%bucaramanga%' then 'sede' else 'campus' end
                         when u.kind::text in ('programa', 'facultad') then 'programa'
                         else 'oficina'
                       end,
               'campus', coalesce(cp.name, ''),
               'plantilla', h.plantilla,
               'estado', h.estado,
               'aprobado_en', h.aprobado_en,
               'secciones', case when h.estado <> 'ok' then '[]'::jsonb else coalesce((
                   select jsonb_agg(jsonb_build_object('clave', s.clave, 'contenido', s.contenido) order by s.orden)
                     from public.informe_secciones s
                    where s.instancia_id = h.id), '[]'::jsonb) end,
               'cifras', case when h.estado <> 'ok' then '[]'::jsonb else coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'clave', c.clave,
                            'etiqueta', c.etiqueta,
                            'unidad', c.unidad,
                            'fuente_tipo', c.fuente_tipo,
                            'fuente', coalesce(nullif(c.foto_fuente, ''), c.fuente_nombre),
                            'valor', coalesce(c.foto_valor, c.valor, c.visto)
                          ) order by c.clave)
                     from public.informe_cifras c
                    where c.instancia_id = h.id and c.incluida), '[]'::jsonb) end
             ) as fila
        from public.informe_instancias h
        join public.units u on u.id = h.unit_id
        left join public.campuses cp on cp.id = u.campus_id
       where h.ciclo_id = inst.ciclo_id
         and h.id <> inst.id
         and case
               when v_nivel = 'general' then h.plantilla = 'C'
               else h.plantilla not in ('C', 'D')
                    and u.kind::text <> 'vicerrectoria'
                    and u.name not ilike 'vicerrector%'
                    and (h.destino = inst.unit_id
                         or (inst.campus_id is not null and u.campus_id = inst.campus_id))
             end
    ) f;

  return jsonb_build_object('nivel', v_nivel, 'unidad', inst.nombre, 'fuentes', v_fuentes);
end;
$$;

revoke all on function public.informe_consolidadores(uuid) from public, anon;
revoke all on function public.informe_consolidador_fuentes(uuid) from public, anon;
grant execute on function public.informe_consolidadores(uuid) to authenticated, service_role;
grant execute on function public.informe_consolidador_fuentes(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
