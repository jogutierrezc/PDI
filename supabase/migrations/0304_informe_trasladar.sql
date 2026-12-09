-- =============================================================================
-- PDI · 0304 · Trasladar lo que una persona subió de un informe a otro
--
-- Requiere 0153, 0192 (informe_gestiona), 0293 y 0284. Idempotente. No cambia datos al
-- aplicarla: solo crea la función.
--
-- Caso: la Vicerrectoría Académica era una sola unidad y recibió lo de Cúcuta y lo de
-- Valledupar (0297 las separa por campus). informe_trasladar pasa al informe de la unidad
-- nueva lo que escribió UNA persona en el informe de la unidad vieja:
--
--   secciones y cifras   las que tienen a esa persona en updated_by
--   anexos               los que tienen a esa persona en created_by
--   libros y presentaciones de la compilación   los que tiene como creado_por
--
-- Reglas:
--   · Solo quien gestiona los informes (informe_gestiona) y los dos informes deben ser del
--     mismo ciclo y distintos.
--   · Lo que el informe de destino ya tiene (misma clave de sección o de cifra) NO se pisa:
--     se deja donde estaba y se cuenta como «omitido».
--   · Los anexos conservan su número si está libre; si no, toman el siguiente. Un texto que
--     diga «Anexo 3» hay que revisarlo a mano.
--   · Con p_aplicar = false (por defecto) solo cuenta, sin mover nada.
--   · Los archivos de los anexos siguen en la carpeta de la unidad de origen del bucket
--     informe-anexos; la ruta no se cambia.
-- =============================================================================

create or replace function public.informe_trasladar(
  p_origen uuid, p_destino uuid, p_autor uuid, p_aplicar boolean default false
)
returns table (que text, mueve int, omitidos int)
language plpgsql
security definer
set search_path = public
as $$
declare
  o record;
  d record;
  v_n int;
  v_om int;
  a record;
  v_sig int;
begin
  -- Desde el editor SQL de Supabase (sin sesión de la app) también vale; desde la app, solo quien gestiona.
  if not (public.informe_gestiona() or (auth.uid() is null and session_user in ('postgres', 'supabase_admin', 'service_role'))) then
    raise exception 'Solo quien gestiona los informes puede trasladar contenido.' using errcode = '42501';
  end if;
  if p_origen = p_destino then
    raise exception 'El informe de origen y el de destino son el mismo.' using errcode = '23514';
  end if;
  select * into o from public.informe_instancias where id = p_origen;
  select * into d from public.informe_instancias where id = p_destino;
  if o.id is null or d.id is null then
    raise exception 'No existe uno de los dos informes.' using errcode = 'P0002';
  end if;
  if o.ciclo_id <> d.ciclo_id then
    raise exception 'Los dos informes deben ser del mismo ciclo.' using errcode = '23514';
  end if;

  -- Deja pasar las escrituras por informe_hijo_guard (informe ya enviado, etc.).
  perform set_config('informe.sistema', 'si', true);

  -- Secciones
  select count(*) filter (where not exists (select 1 from public.informe_secciones z where z.instancia_id = p_destino and z.clave = s.clave)),
         count(*) filter (where exists (select 1 from public.informe_secciones z where z.instancia_id = p_destino and z.clave = s.clave))
    into v_n, v_om
    from public.informe_secciones s where s.instancia_id = p_origen and s.updated_by = p_autor;
  if p_aplicar then
    update public.informe_secciones s set instancia_id = p_destino
     where s.instancia_id = p_origen and s.updated_by = p_autor
       and not exists (select 1 from public.informe_secciones z where z.instancia_id = p_destino and z.clave = s.clave);
  end if;
  que := 'secciones'; mueve := v_n; omitidos := v_om; return next;

  -- Cifras
  select count(*) filter (where not exists (select 1 from public.informe_cifras z where z.instancia_id = p_destino and z.clave = s.clave)),
         count(*) filter (where exists (select 1 from public.informe_cifras z where z.instancia_id = p_destino and z.clave = s.clave))
    into v_n, v_om
    from public.informe_cifras s where s.instancia_id = p_origen and s.updated_by = p_autor;
  if p_aplicar then
    update public.informe_cifras s set instancia_id = p_destino
     where s.instancia_id = p_origen and s.updated_by = p_autor
       and not exists (select 1 from public.informe_cifras z where z.instancia_id = p_destino and z.clave = s.clave);
  end if;
  que := 'cifras'; mueve := v_n; omitidos := v_om; return next;

  -- Anexos (conservan el número si está libre; si no, el siguiente)
  select count(*) into v_n from public.informe_anexos x where x.instancia_id = p_origen and x.created_by = p_autor;
  if p_aplicar then
    for a in select x.id, x.n from public.informe_anexos x
              where x.instancia_id = p_origen and x.created_by = p_autor order by x.n
    loop
      if exists (select 1 from public.informe_anexos z where z.instancia_id = p_destino and z.n = a.n) then
        select coalesce(max(z.n), 0) + 1 into v_sig from public.informe_anexos z where z.instancia_id = p_destino;
        update public.informe_anexos set instancia_id = p_destino, n = v_sig where id = a.id;
      else
        update public.informe_anexos set instancia_id = p_destino where id = a.id;
      end if;
    end loop;
  end if;
  que := 'anexos'; mueve := v_n; omitidos := 0; return next;

  -- Compilación (puede no existir si no se aplicó 0293 / 0284)
  if to_regclass('public.informe_compilacion_libros') is not null then
    select count(*) into v_n from public.informe_compilacion_libros where instancia_id = p_origen and creado_por = p_autor;
    if p_aplicar then
      update public.informe_compilacion_libros set instancia_id = p_destino where instancia_id = p_origen and creado_por = p_autor;
    end if;
    que := 'libros de la compilación'; mueve := v_n; omitidos := 0; return next;
  end if;
  if to_regclass('public.informe_presentaciones') is not null then
    select count(*) into v_n from public.informe_presentaciones where instancia_id = p_origen and creado_por = p_autor;
    if p_aplicar then
      update public.informe_presentaciones set instancia_id = p_destino where instancia_id = p_origen and creado_por = p_autor;
    end if;
    que := 'presentaciones'; mueve := v_n; omitidos := 0; return next;
  end if;

  perform set_config('informe.sistema', '', true);
end;
$$;

comment on function public.informe_trasladar(uuid, uuid, uuid, boolean) is
  'Pasa de un informe a otro lo que una persona escribió (secciones, cifras, anexos, compilación). p_aplicar=false solo cuenta.';

revoke all on function public.informe_trasladar(uuid, uuid, uuid, boolean) from public, anon;
grant execute on function public.informe_trasladar(uuid, uuid, uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
