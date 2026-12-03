-- =============================================================================
-- 0300 · UDES en Cifras: notas de procedencia por desglose, tabla o visor.
--
-- Una nota explica de dónde sale una cifra: qué se contó, con qué corte, qué
-- regla se aplicó, quién la entregó. Se escribe en la intranet (Diseño) y se
-- muestra bajo el bloque en la ficha pública y como fila «Nota» en la hoja del
-- Boletín en PDF.
--
--   od_notes   una nota por (informe, conjunto). `key` es «tipo:id» del
--              conjunto, el mismo que usa el registro de descargas:
--              desglose:<clave>, mapa:<clave>, mapa_calor:<clave>,
--              tuberia:, historico:, tabla:, ranking:, medallero:, libre:,
--              modelo:, saber_pro:, saber_tyt:, indicadores:<slot> (un tablero)
--              e indicador:<clave> (un indicador, en su hoja del Boletín).
--
-- Seguridad como el resto de od_*: lectura pública si el informe es público;
-- escritura de planeacion en adelante. Idempotente.
-- =============================================================================

create table if not exists public.od_notes (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.od_reports (id) on delete cascade,
  key        text not null check (length(key) between 3 and 200),
  body       text not null check (length(btrim(body)) > 0 and length(body) <= 2000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  constraint od_notes_key_unique unique (report_id, key)
);

comment on table public.od_notes is
  'Notas de procedencia de un conjunto de un informe de UDES en Cifras: de dónde viene la cifra.';

create or replace function public.od_notes_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists od_notes_touch on public.od_notes;
create trigger od_notes_touch before insert or update on public.od_notes
  for each row execute function public.od_notes_touch();

alter table public.od_notes enable row level security;

drop policy if exists od_notes_write on public.od_notes;
create policy od_notes_write on public.od_notes for all to authenticated
  using (public.has_role_at_least('planeacion'))
  with check (public.has_role_at_least('planeacion'));

drop policy if exists od_notes_read on public.od_notes;
create policy od_notes_read on public.od_notes for select to anon, authenticated
  using (public.od_can_read(report_id));

grant select on public.od_notes to anon, authenticated;
grant insert, update, delete on public.od_notes to authenticated;

-- Al abrir un periodo nuevo, las notas pasan al informe copiado: la
-- procedencia de una cifra no cambia porque cambie el periodo.
create or replace function public.od_copy_notes(source_period uuid, target_period uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  copied integer;
begin
  if not public.has_role_at_least('planeacion') then
    raise exception 'Solo Planeación copia notas.' using errcode = '42501';
  end if;
  insert into public.od_notes (report_id, key, body)
  select r2.id, n.key, n.body
  from public.od_notes n
  join public.od_reports r1 on r1.id = n.report_id and r1.period_id = source_period
  join public.od_reports r2 on r2.slug = r1.slug and r2.period_id = target_period
  on conflict (report_id, key) do nothing;
  get diagnostics copied = row_count;
  return copied;
end;
$$;

revoke all on function public.od_copy_notes(uuid, uuid) from public, anon;
grant execute on function public.od_copy_notes(uuid, uuid) to authenticated;
