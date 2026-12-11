-- =============================================================================
-- PDI · 0311 · El consolidador es solo de la Rectoría
--
-- Reemplaza las dos funciones de lectura de 0309. Idempotente. No cambia tablas.
--
--   · Lo usa quien pertenece a la unidad del informe rectoral (plantilla D), y la
--     administración de la plataforma. Las vicerrectorías no consolidan.
--   · Lo alimentan TODAS las vicerrectorías, más Internacionalización y
--     Planeación. No entran facultades, programas ni rectorías de campus.
--   · Las cifras son las que escribió cada oficina (excel, manual, url). Nada de
--     UDES en Cifras ni del cálculo en vivo del Plan de Desarrollo.
--   · Llegan también los borradores: la pantalla decide cuáles se pueden usar
--     según cuánto llevan escrito.
-- =============================================================================

create or replace function public.informe_consolida(unidad uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- No sirve informe_actor: a Planeación le responde que sí sobre cualquier unidad.
  select public.has_role_at_least('admin')
      or (public.has_screen('informes')
          and (public.unit_role_at(unidad) is not null
               or exists (select 1 from public.informe_mis_unidades() m where m.unit_id = unidad)));
$$;
revoke all on function public.informe_consolida(uuid) from public, anon, authenticated;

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
     and i.plantilla = 'D'
     and public.informe_consolida(i.unit_id)
   order by u.name;
$$;

create or replace function public.informe_consolidador_fuentes(p_instancia uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inst      record;
  v_fuentes jsonb;
begin
  select i.id, i.unit_id, i.ciclo_id, i.plantilla, u.name::text as nombre
    into inst
    from public.informe_instancias i
    join public.units u on u.id = i.unit_id
   where i.id = p_instancia;

  if inst.id is null or not public.informe_consolida(inst.unit_id) then
    raise exception 'Sin permiso para ver el consolidado' using errcode = '42501';
  end if;
  if inst.plantilla <> 'D' then
    raise exception 'Solo el informe de la Rectoría (plantilla D) consolida' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(f.fila order by f.nombre), '[]'::jsonb)
    into v_fuentes
    from (
      select u.name::text as nombre,
             jsonb_build_object(
               'instancia_id', h.id,
               'unit_id', h.unit_id,
               'nombre', u.name,
               'tipo', case when u.kind::text = 'vicerrectoria' or u.name ilike 'vicerrector%' then 'vicerrectoria' else 'oficina' end,
               'campus', coalesce(cp.name, ''),
               'plantilla', h.plantilla,
               'estado', h.estado,
               'aprobado_en', h.aprobado_en,
               'secciones', coalesce((
                   select jsonb_agg(jsonb_build_object('clave', s.clave, 'contenido', s.contenido) order by s.orden)
                     from public.informe_secciones s
                    where s.instancia_id = h.id), '[]'::jsonb),
               'cifras', coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'clave', c.clave,
                            'etiqueta', c.etiqueta,
                            'unidad', c.unidad,
                            'seccion', c.seccion_clave,
                            'fuente', coalesce(nullif(c.foto_fuente, ''), c.fuente_nombre),
                            'valor', coalesce(c.foto_valor, c.valor),
                            'anterior', c.anterior,
                            'meta', c.meta
                          ) order by c.clave)
                     from public.informe_cifras c
                    where c.instancia_id = h.id and c.incluida and c.fuente_tipo in ('excel', 'manual', 'url')), '[]'::jsonb),
               'anexos', coalesce((
                   select jsonb_agg(jsonb_build_object('n', a.n, 'nombre', a.nombre, 'descripcion', a.descripcion) order by a.n)
                     from public.informe_anexos a
                    where a.instancia_id = h.id), '[]'::jsonb)
             ) as fila
        from public.informe_instancias h
        join public.units u on u.id = h.unit_id
        left join public.campuses cp on cp.id = u.campus_id
       where h.ciclo_id = inst.ciclo_id
         and h.id <> inst.id
         and h.plantilla not in ('C', 'D')
         and u.kind::text not in ('programa', 'facultad')
         and (u.kind::text = 'vicerrectoria' or u.name ilike 'vicerrector%'
              or u.name ilike '%internacional%' or u.name ilike '%planeaci%')
    ) f;

  return jsonb_build_object('nivel', 'general', 'unidad', inst.nombre, 'fuentes', v_fuentes);
end;
$$;

revoke all on function public.informe_consolidadores(uuid) from public, anon;
revoke all on function public.informe_consolidador_fuentes(uuid) from public, anon;
grant execute on function public.informe_consolidadores(uuid) to authenticated, service_role;
grant execute on function public.informe_consolidador_fuentes(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
