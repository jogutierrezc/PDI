-- =============================================================================
-- PDI · 0302 · Las cifras vivas de un informe salen del campus de su unidad
--
-- Requiere 0153 (informe_vivas_de) y 0297 (units.campus_id). Idempotente.
--
-- Hay una Vicerrectoría Académica por campus (0297), cada una con su informe. Pero las
-- cifras vivas (UDES en Cifras y PDI) se pedían «a toda la UDES» salvo que quien
-- diligenciaba eligiera una sede a mano en cada indicador: el informe de Cúcuta y el de
-- Valledupar leían el mismo número institucional y parecían mezclados.
--
-- Ahora, si la consulta de la cifra no trae sede, se usa la sede de la unidad del
-- informe. Si la cifra pide una sede a propósito, esa gana. Las unidades sin sede
-- (facultades, oficinas generales) siguen como antes: toda la UDES.
-- =============================================================================

create or replace function public.informe_vivas_de(p_instancia uuid)
returns table (clave text, fuente_tipo text, valor numeric, fuente text, corte text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inst  record;
  c     record;
  q     jsonb;
  anio  int;
  r     record;
  v_sede text;
begin
  select i.id, i.unit_id, i.ciclo_id, ci.anio into inst
    from public.informe_instancias i
    join public.informe_ciclos ci on ci.id = i.ciclo_id
   where i.id = p_instancia;
  if not found then
    return;
  end if;

  -- La sede de la unidad (Vicerrectoría Académica de Cúcuta → «cucuta»); nula si la unidad es de toda la UDES.
  select cp.slug into v_sede
    from public.units u
    join public.campuses cp on cp.id = u.campus_id
   where u.id = inst.unit_id;

  for c in
    select x.* from public.informe_cifras x where x.instancia_id = p_instancia order by x.clave
  loop
    clave := c.clave;
    fuente_tipo := c.fuente_tipo;
    valor := null; fuente := null; corte := null;
    if c.fuente_tipo in ('auto', 'pdi') then
      select coalesce(f.consulta, '{}'::jsonb) into q
        from public.informe_fuentes f
       where f.clave = coalesce(nullif(c.fuente_clave, ''), c.clave);
      q := coalesce(q, '{}'::jsonb) || c.consulta;
      if v_sede is not null and coalesce(q ->> 'sede', '') = '' then
        q := q || jsonb_build_object('sede', v_sede);
      end if;
      anio := coalesce(nullif(q ->> 'anio', '')::int, inst.anio);
      if c.fuente_tipo = 'auto' then
        select * into r from public.informe_valor_od(q, anio);
      else
        select * into r from public.informe_valor_pdi(q, anio);
      end if;
      valor := r.valor; fuente := r.fuente; corte := r.corte;
    elsif c.fuente_tipo = 'aportes' then
      select sum(h.foto_valor) into valor
        from public.informe_cifras h
        join public.informe_instancias hi on hi.id = h.instancia_id
       where hi.ciclo_id = inst.ciclo_id and hi.destino = inst.unit_id and hi.estado = 'ok'
         and h.clave = c.clave and h.incluida;
      fuente := 'Aportes aprobados';
    else
      valor := c.valor;
      fuente := nullif(c.fuente_nombre, '');
    end if;
    q := null;
    return next;
  end loop;
end;
$$;

revoke all on function public.informe_vivas_de(uuid) from public, anon, authenticated;
grant execute on function public.informe_vivas_de(uuid) to service_role;

notify pgrst, 'reload schema';
