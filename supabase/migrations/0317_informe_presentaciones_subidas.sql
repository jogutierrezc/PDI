-- =============================================================================
-- Informes de gestión · 0317 · Presentaciones PowerPoint subidas por las unidades.
--
-- Además de las que arma Pilo (0284), cada programa o unidad puede subir sus propias
-- presentaciones .pptx para tenerlas en un solo sitio, junto a su informe. El archivo
-- va al bucket privado «informe-presentaciones» (máximo 100 MB, solo .pptx) en la ruta
-- <instancia_id>/<uuid>.pptx; el registro (título, nota, tamaño, quién y cuándo) vive
-- en esta tabla.
--
-- Acceso (mismo patrón que informe_presentaciones, sin llave de rol global):
--   · Ver y descargar: quien ve la instancia (informe_instancia_visible).
--   · Subir:           quien ve la instancia; la fila queda a su nombre.
--   · Editar título/nota y borrar: quien la subió o Planeación.
--
-- Servidor propio: el servicio de Storage también limita el tamaño (variable
-- FILE_SIZE_LIMIT, por defecto 50 MB) y el proxy limita el cuerpo de la petición.
-- Ambos deben permitir al menos 100 MB o la subida falla antes de llegar al bucket.
--
-- Es idempotente. Se aplica después de 0316.
-- =============================================================================

create table if not exists public.informe_presentaciones_subidas (
  id              uuid primary key default gen_random_uuid(),
  instancia_id    uuid not null references public.informe_instancias(id) on delete cascade,
  titulo          text not null,
  nota            text,
  archivo_ruta    text not null unique,
  archivo_nombre  text not null,
  tamano_bytes    bigint not null,
  subido_por      uuid default auth.uid() references public.profiles(id) on delete set null,
  subido_en       timestamptz not null default now(),
  constraint informe_pres_subidas_titulo check (char_length(titulo) between 1 and 200),
  constraint informe_pres_subidas_nota check (nota is null or char_length(nota) <= 500),
  constraint informe_pres_subidas_nombre check (char_length(archivo_nombre) between 1 and 255),
  constraint informe_pres_subidas_tam check (tamano_bytes > 0 and tamano_bytes <= 104857600),
  constraint informe_pres_subidas_ruta check (archivo_ruta ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pptx$')
);

comment on table public.informe_presentaciones_subidas is
  'Presentaciones .pptx que las unidades suben a su informe de gestión (archivo en el bucket informe-presentaciones, hasta 100 MB).';

create index if not exists informe_pres_subidas_instancia_idx
  on public.informe_presentaciones_subidas (instancia_id, subido_en desc);

alter table public.informe_presentaciones_subidas enable row level security;

drop policy if exists informe_pres_subidas_read on public.informe_presentaciones_subidas;
create policy informe_pres_subidas_read on public.informe_presentaciones_subidas for select to authenticated
  using (public.informe_instancia_visible(instancia_id));

drop policy if exists informe_pres_subidas_insert on public.informe_presentaciones_subidas;
create policy informe_pres_subidas_insert on public.informe_presentaciones_subidas for insert to authenticated
  with check (subido_por = auth.uid() and public.informe_instancia_visible(instancia_id) and archivo_ruta like instancia_id::text || '/%');

drop policy if exists informe_pres_subidas_update on public.informe_presentaciones_subidas;
create policy informe_pres_subidas_update on public.informe_presentaciones_subidas for update to authenticated
  using ((subido_por = auth.uid() and public.informe_instancia_visible(instancia_id)) or public.has_role_at_least('planeacion'))
  with check ((subido_por = auth.uid() and public.informe_instancia_visible(instancia_id)) or public.has_role_at_least('planeacion'));

drop policy if exists informe_pres_subidas_delete on public.informe_presentaciones_subidas;
create policy informe_pres_subidas_delete on public.informe_presentaciones_subidas for delete to authenticated
  using ((subido_por = auth.uid() and public.informe_instancia_visible(instancia_id)) or public.has_role_at_least('planeacion'));

revoke all on public.informe_presentaciones_subidas from anon;
grant select, insert, update, delete on public.informe_presentaciones_subidas to authenticated;

-- -----------------------------------------------------------------------------
-- Archivos. Mismo cuidado que 0027: si quien aplica la migración no es dueño de
-- storage.objects, lo demás queda aplicado y el aviso dice qué crear a mano.
-- La primera carpeta de la ruta es la instancia; la ruta mal formada no concede nada.
-- -----------------------------------------------------------------------------

do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('informe-presentaciones', 'informe-presentaciones', false, 104857600,
          array['application/vnd.openxmlformats-officedocument.presentationml.presentation'])
  on conflict (id) do update
    set file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types,
        public = false;

  execute 'drop policy if exists informe_pres_archivo_lectura on storage.objects';
  execute $pol$
    create policy informe_pres_archivo_lectura on storage.objects
      for select to authenticated
      using (
        bucket_id = 'informe-presentaciones'
        and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
                 then public.informe_instancia_visible(((storage.foldername(name))[1])::uuid)
                 else false end
      )
  $pol$;

  execute 'drop policy if exists informe_pres_archivo_escritura on storage.objects';
  execute $pol$
    create policy informe_pres_archivo_escritura on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'informe-presentaciones'
        and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
                 then public.informe_instancia_visible(((storage.foldername(name))[1])::uuid)
                 else false end
      )
  $pol$;

  execute 'drop policy if exists informe_pres_archivo_borrado on storage.objects';
  execute $pol$
    create policy informe_pres_archivo_borrado on storage.objects
      for delete to authenticated
      using (
        bucket_id = 'informe-presentaciones'
        and (
          public.has_role_at_least('planeacion')
          or exists (
            select 1 from public.informe_presentaciones_subidas s
            where s.archivo_ruta = storage.objects.name and s.subido_por = auth.uid()
          )
        )
      )
  $pol$;
exception
  when insufficient_privilege or undefined_table then
    raise notice 'No se pudo crear el bucket informe-presentaciones ni sus políticas (el rol no es dueño de storage.objects). Cree el bucket privado (100 MB, solo .pptx) y las políticas desde el panel de Storage.';
end
$$;
