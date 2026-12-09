-- =============================================================================
-- PDI · 0305 · La gráfica por defecto de un desglose puede ser cualquiera de las seis
--
-- od_chart_kind tenía circular, barras, lineas y composicion. Los desgloses también se
-- leen en «líneas y barras» (combinada) y «barras y línea» (comparar): ahora se pueden
-- dejar como la gráfica activa desde Estructura › Desglose › Gráfica por defecto.
-- Idempotente.
-- =============================================================================

alter type public.od_chart_kind add value if not exists 'combinada';
alter type public.od_chart_kind add value if not exists 'comparar';

notify pgrst, 'reload schema';
