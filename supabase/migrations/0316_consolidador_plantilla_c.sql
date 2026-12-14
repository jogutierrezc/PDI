-- =============================================================================
-- PDI · 0316 · El consolidador lee las vicerrectorías que usan la plantilla C
--
-- Reemplaza informe_consolidador_fuentes de 0314. Idempotente. No cambia tablas.
-- Se descartaba todo informe de plantilla C (la de las rectorías de campus), y
-- las vicerrectorías que la usan quedaban por fuera. A las rectorías de campus
-- ya las excluye el filtro por unidad.
-- =============================================================================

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
  v_sin     jsonb;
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
         and h.plantilla <> 'D'
         and u.kind::text not in ('programa', 'facultad')
         and (u.kind::text = 'vicerrectoria' or u.name ilike 'vicerrector%'
              or u.name ilike '%internacional%' or u.name ilike '%planeaci%')
    ) f;

  -- Las que deberían alimentar el informe y todavía no lo han abierto en este ciclo.
  select coalesce(jsonb_agg(u.name order by u.name), '[]'::jsonb)
    into v_sin
    from public.units u
   where u.id <> inst.unit_id
     and u.kind::text not in ('programa', 'facultad')
     and (u.kind::text = 'vicerrectoria' or u.name ilike 'vicerrector%'
          or u.name ilike '%internacional%' or u.name ilike '%planeaci%')
     and not exists (select 1 from public.informe_instancias i where i.ciclo_id = inst.ciclo_id and i.unit_id = u.id);

  return jsonb_build_object('nivel', 'general', 'unidad', inst.nombre, 'fuentes', v_fuentes, 'sin_informe', v_sin);
end;
$$;

notify pgrst, 'reload schema';
