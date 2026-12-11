-- =============================================================================
-- PDI · 0312 · Solicitudes de eliminación de cuenta de Pilo
--
-- Google Play y App Store exigen que la persona pueda eliminar su cuenta (en la
-- app y desde una página web); la Ley 1581 de 2012 y el RGPD, que quede
-- constancia de lo pedido y se responda en plazo.
--
--   pilo_solicitudes_eliminacion   una fila por solicitud: es la constancia.
--       completada   ya se borró.
--       pendiente    requiere atención de una persona (cuenta de la intranet,
--                    o el borrado falló). Plazo: 15 días hábiles.
--       sin_cuenta   ese correo no tenía cuenta de Pilo.
--
-- La escribe solo la función `pilo-privacidad` (rol de servicio). La
-- administración la lee y marca las pendientes como atendidas.
--
-- Requiere 0175 (códigos por correo). Idempotente.
-- =============================================================================

create table if not exists public.pilo_solicitudes_eliminacion (
  id          bigint generated always as identity primary key,
  radicado    text not null unique,
  email       text not null,
  alcance     text not null check (alcance in ('cuenta', 'datos')),
  origen      text not null check (origen in ('web', 'app')),
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'completada', 'sin_cuenta')),
  creada_en   timestamptz not null default now(),
  limite      date not null,
  atendida_en timestamptz
);

comment on table public.pilo_solicitudes_eliminacion is
  'Pilo (0312): constancia de las solicitudes de eliminación de cuenta o de datos. Escribe la función pilo-privacidad.';

create index if not exists pilo_solicitudes_pendientes_idx
  on public.pilo_solicitudes_eliminacion (limite) where estado = 'pendiente';

alter table public.pilo_solicitudes_eliminacion enable row level security;
revoke all on public.pilo_solicitudes_eliminacion from public, anon, authenticated;
grant select, update on public.pilo_solicitudes_eliminacion to authenticated;
grant all on public.pilo_solicitudes_eliminacion to service_role;

drop policy if exists pilo_solicitudes_admin_lee on public.pilo_solicitudes_eliminacion;
create policy pilo_solicitudes_admin_lee on public.pilo_solicitudes_eliminacion for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active and p.role = 'admin'));

drop policy if exists pilo_solicitudes_admin_atiende on public.pilo_solicitudes_eliminacion;
create policy pilo_solicitudes_admin_atiende on public.pilo_solicitudes_eliminacion for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active and p.role = 'admin'));

notify pgrst, 'reload schema';
