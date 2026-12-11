-- =============================================================================
-- PDI · 0313 · Pilo contigo
--
-- Un padre, madre o acudiente pide saber cómo va un estudiante. El estudiante
-- aprueba o rechaza desde su correo institucional, y puede quitar el permiso
-- cuando quiera.
--
--   pilo_contigo_vinculos    una fila por pareja acudiente–estudiante.
--   pilo_contigo_sesiones    quien confirmó su correo con un código. El
--                            acudiente NO tiene usuario de Auth: así no puede
--                            leer nada de la base.
--
-- Las dos las toca solo la función `pilo-contigo` (rol de servicio).
-- Requiere 0175 (códigos por correo). Idempotente.
-- =============================================================================

create table if not exists public.pilo_contigo_vinculos (
  id               uuid primary key default gen_random_uuid(),
  acudiente_email  text not null,
  acudiente_nombre text not null,
  parentesco       text not null check (parentesco in ('padre', 'madre', 'acudiente')),
  estudiante_email text not null,
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado', 'revocado')),
  comparte_estado  boolean not null default false,
  comparte_consejos boolean not null default false,
  pedida_en        timestamptz not null default now(),
  -- Sin respuesta a esta hora, la solicitud no vale.
  responder_antes  timestamptz not null,
  decidida_en      timestamptz,
  -- El permiso termina con el semestre.
  vence            date,
  consultada_en    timestamptz,
  unique (acudiente_email, estudiante_email)
);

create index if not exists pilo_contigo_estudiante_idx on public.pilo_contigo_vinculos (estudiante_email);

create table if not exists public.pilo_contigo_sesiones (
  token_hash text primary key,
  email      text not null,
  rol        text not null check (rol in ('acudiente', 'estudiante')),
  expira     timestamptz not null
);

alter table public.pilo_contigo_vinculos enable row level security;
alter table public.pilo_contigo_sesiones enable row level security;
revoke all on public.pilo_contigo_vinculos, public.pilo_contigo_sesiones from public, anon, authenticated;
grant all on public.pilo_contigo_vinculos, public.pilo_contigo_sesiones to service_role;

notify pgrst, 'reload schema';
