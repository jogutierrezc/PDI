-- =============================================================================
-- PDI · 0315 · Pilo contigo: la cuenta del acudiente
--
-- El acudiente confirma su correo (cualquiera) con un código y completa sus
-- datos una sola vez, aceptando los términos de Pilo contigo. Sigue sin ser un
-- usuario de Auth: la tabla la toca solo la función `pilo-contigo`.
-- Requiere 0313. Idempotente.
-- =============================================================================

create table if not exists public.pilo_contigo_acudientes (
  email            text primary key,
  nombre           text not null,
  tipo_documento   text not null check (tipo_documento in ('CC', 'CE', 'PPT', 'PA')),
  documento        text not null,
  ciudad           text not null,
  barrio           text not null,
  -- Qué versión de los términos aceptó y cuándo (prueba de la autorización).
  terminos_version text not null,
  aceptado_en      timestamptz not null default now(),
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

alter table public.pilo_contigo_acudientes enable row level security;
revoke all on public.pilo_contigo_acudientes from public, anon, authenticated;
grant all on public.pilo_contigo_acudientes to service_role;

notify pgrst, 'reload schema';
