-- =============================================================================
-- PDI · 0310 · Tareas largas de Pilo (compilador y consolidador de informes)
--
-- Requiere 0169 (informe_instancia_visible). Idempotente.
--
-- DECISIÓN. La función de borde no puede esperar a un modelo que razona varios
-- minutos. La pantalla ANOTA la tarea aquí; un proceso en la Mac donde corre
-- Pilo Astra la recoge, la ejecuta sin límite de la función y va guardando el
-- avance. La pantalla lo consulta y se puede cerrar el navegador.
--   · pilo_tareas: cada quien ve solo las suyas; se crean y cancelan por funciones.
--   · El proceso de la Mac entra con la clave pública MÁS un secreto propio; la
--     base guarda solo su huella (sha256). No usa la clave de servicio.
--   · Un pedido igual que aún no se ha entregado se reutiliza: si cerró el
--     navegador, al volver a pedirlo recibe lo que ya estaba hecho.
--
-- Todo DELETE y UPDATE lleva WHERE (ver 0095).
-- =============================================================================

create table if not exists public.pilo_tareas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('compilador', 'consolidador', 'validacion')),
  instancia_id uuid not null references public.informe_instancias(id) on delete cascade,
  creado_por uuid not null,
  pedido jsonb not null,
  huella text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'lista', 'error', 'cancelada')),
  pasos jsonb not null default '[]'::jsonb,
  pensamiento text not null default '',
  pensamiento_n int not null default 0,
  palabras int not null default 0,
  resultado jsonb,
  error jsonb,
  intentos int not null default 0,
  creado_en timestamptz not null default now(),
  latido_en timestamptz,
  terminada_en timestamptz,
  entregada_en timestamptz
);

-- Por si la tabla se creó con una versión anterior, sin la validación.
alter table public.pilo_tareas drop constraint if exists pilo_tareas_tipo_check;
alter table public.pilo_tareas add constraint pilo_tareas_tipo_check check (tipo in ('compilador', 'consolidador', 'validacion'));

create index if not exists pilo_tareas_cola on public.pilo_tareas (creado_en) where estado in ('pendiente', 'en_curso');
create index if not exists pilo_tareas_mias on public.pilo_tareas (creado_por, instancia_id, huella);

alter table public.pilo_tareas enable row level security;
drop policy if exists pilo_tareas_mias on public.pilo_tareas;
create policy pilo_tareas_mias on public.pilo_tareas for select to authenticated
  using (creado_por = auth.uid());
revoke all on public.pilo_tareas from anon, authenticated;
grant select on public.pilo_tareas to authenticated;

-- El proceso de la Mac: una sola fila. Sin políticas: nadie la lee por la API.
create table if not exists public.pilo_trabajador (
  id int primary key default 1 check (id = 1),
  secreto_hash text not null,
  visto_en timestamptz
);
alter table public.pilo_trabajador enable row level security;
revoke all on public.pilo_trabajador from anon, authenticated;

-- ---------- Lo que usa la pantalla -------------------------------------------

create or replace function public.pilo_tarea_crear(p_tipo text, p_instancia uuid, p_pedido jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_huella text := md5(p_pedido::text);
  v_id uuid;
begin
  if auth.uid() is null or not public.informe_instancia_visible(p_instancia) then
    raise exception 'Sin permiso sobre este informe.';
  end if;
  if octet_length(p_pedido::text) > 4000000 then
    raise exception 'El pedido es demasiado grande.';
  end if;
  select id into v_id from public.pilo_tareas
   where creado_por = auth.uid() and instancia_id = p_instancia and tipo = p_tipo and huella = v_huella
     and estado in ('pendiente', 'en_curso', 'lista') and entregada_en is null
     and creado_en > now() - interval '2 days'
   order by creado_en desc limit 1;
  if v_id is not null then
    return v_id;
  end if;
  if (select count(*) from public.pilo_tareas where creado_por = auth.uid() and estado in ('pendiente', 'en_curso')) >= 20 then
    raise exception 'Ya tiene muchas tareas en espera. Espere a que terminen o cancélelas.';
  end if;
  insert into public.pilo_tareas (tipo, instancia_id, creado_por, pedido, huella)
  values (p_tipo, p_instancia, auth.uid(), p_pedido, v_huella)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.pilo_tarea_cancelar(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.pilo_tareas set estado = 'cancelada', terminada_en = now()
   where id = p_id and creado_por = auth.uid() and estado in ('pendiente', 'en_curso');
$$;

create or replace function public.pilo_tarea_entregada(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.pilo_tareas set entregada_en = now()
   where id = p_id and creado_por = auth.uid() and estado in ('lista', 'error', 'cancelada');
$$;

create or replace function public.pilo_trabajador_activo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.pilo_trabajador where id = 1 and visto_en > now() - interval '90 seconds');
$$;

-- ---------- Lo que usa el proceso de la Mac ------------------------------------

create or replace function public.pilo_trabajador_entrar(p_secreto text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.pilo_trabajador set visto_en = now()
   where id = 1 and secreto_hash = encode(sha256(convert_to(coalesce(p_secreto, ''), 'utf8')), 'hex');
  if not found then
    raise exception 'Secreto del trabajador inválido.';
  end if;
end;
$$;

create or replace function public.pilo_trabajador_tomar(p_secreto text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.pilo_tareas%rowtype;
begin
  perform public.pilo_trabajador_entrar(p_secreto);
  -- Una tarea sin latido es que la Mac se apagó a mitad: vuelve a la cola (hasta tres veces).
  update public.pilo_tareas
     set estado = case when intentos < 3 then 'pendiente' else 'error' end,
         error = case when intentos < 3 then null else '{"code":"interrumpida","message":"La tarea se interrumpió tres veces."}'::jsonb end,
         pasos = '[]'::jsonb, pensamiento = '', pensamiento_n = 0
   where estado = 'en_curso' and latido_en < now() - interval '5 minutes';

  select * into t from public.pilo_tareas where estado = 'pendiente'
   order by creado_en for update skip locked limit 1;
  if not found then
    return null;
  end if;
  update public.pilo_tareas set estado = 'en_curso', intentos = intentos + 1, latido_en = now() where id = t.id;
  return jsonb_build_object('id', t.id, 'tipo', t.tipo, 'pedido', t.pedido);
end;
$$;

-- Devuelve false si la tarea ya no se quiere (cancelada): el proceso la suelta.
create or replace function public.pilo_trabajador_avance(
  p_secreto text, p_id uuid, p_pasos jsonb, p_pensamiento text, p_pensamiento_n int, p_palabras int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.pilo_trabajador_entrar(p_secreto);
  update public.pilo_tareas
     set pasos = pasos || coalesce(p_pasos, '[]'::jsonb),
         pensamiento = right(coalesce(p_pensamiento, ''), 8000),
         pensamiento_n = coalesce(p_pensamiento_n, 0),
         palabras = coalesce(p_palabras, 0),
         latido_en = now()
   where id = p_id and estado = 'en_curso';
  return found;
end;
$$;

create or replace function public.pilo_trabajador_terminar(p_secreto text, p_id uuid, p_resultado jsonb, p_error jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.pilo_trabajador_entrar(p_secreto);
  update public.pilo_tareas
     set estado = case when p_error is null then 'lista' else 'error' end,
         resultado = p_resultado, error = p_error, terminada_en = now()
   where id = p_id and estado = 'en_curso';
end;
$$;

revoke all on function public.pilo_tarea_crear(text, uuid, jsonb) from public, anon;
revoke all on function public.pilo_tarea_cancelar(uuid) from public, anon;
revoke all on function public.pilo_tarea_entregada(uuid) from public, anon;
revoke all on function public.pilo_trabajador_activo() from public, anon;
grant execute on function public.pilo_tarea_crear(text, uuid, jsonb) to authenticated;
grant execute on function public.pilo_tarea_cancelar(uuid) to authenticated;
grant execute on function public.pilo_tarea_entregada(uuid) to authenticated;
grant execute on function public.pilo_trabajador_activo() to authenticated;

revoke all on function public.pilo_trabajador_entrar(text) from public, anon, authenticated;
revoke all on function public.pilo_trabajador_tomar(text) from public;
revoke all on function public.pilo_trabajador_avance(text, uuid, jsonb, text, int, int) from public;
revoke all on function public.pilo_trabajador_terminar(text, uuid, jsonb, jsonb) from public;
grant execute on function public.pilo_trabajador_tomar(text) to anon, authenticated;
grant execute on function public.pilo_trabajador_avance(text, uuid, jsonb, text, int, int) to anon, authenticated;
grant execute on function public.pilo_trabajador_terminar(text, uuid, jsonb, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
