-- =============================================================================
-- 0301 · UDES en Cifras: fuente externa.
--
-- Cada indicador, desglose, mapa, tabla o visor dice quién lo reporta
-- (od_offices). Una oficina puede ser una dependencia de la UDES o una entidad
-- externa (SNIES, ICFES, Ministerio…). `external` marca las segundas: el portal,
-- el CSV y el Boletín las rotulan «(fuente externa)» junto al nombre.
-- Idempotente.
-- =============================================================================

alter table public.od_offices add column if not exists external boolean not null default false;

comment on column public.od_offices.external is
  'La fuente no es una dependencia de la UDES: se rotula «fuente externa» junto a su nombre.';
