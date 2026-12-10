-- =============================================================================
-- PDI · 0308 · UDES en Cifras: ortografía de los textos del boletín y del portal
--
-- Corrige en los datos del periodo (títulos, descripciones, categorías, celdas,
-- notas y textos del boletín) las faltas encontradas en «Boletín UDES en Cifras
-- v8», y quita la nota interna «queda oculta hasta que se revise».
--
-- No cambia cifras ni claves internas. No toca ediciones ya congeladas ni
-- nombres de personas. Se puede ejecutar varias veces.
-- Al final muestra cuántas filas cambió en cada columna.
-- =============================================================================

begin;

drop table if exists pg_temp.ortografia, pg_temp.cambios;
create temp table ortografia (n serial primary key, busca text not null, pone text not null);
create temp table cambios (tabla text, columna text, filas int, aviso text);

insert into ortografia (busca, pone) values
  ('Promedio de %_', 'Promedio de % '),
  ('\mNumero\M', 'Número'),
  ('\mnumero\M', 'número'),
  ('\mNUMERO\M', 'NÚMERO'),
  ('\mNumeros\M', 'Números'),
  ('\mIndice\M', 'Índice'),
  ('\mINDICE\M', 'ÍNDICE'),
  ('\mHistorico\M', 'Histórico'),
  ('\mHISTORICO\M', 'HISTÓRICO'),
  ('\mInvestigacion\M', 'Investigación'),
  ('\mINVESTIGACION\M', 'INVESTIGACIÓN'),
  ('\mEXTENSION\M', 'EXTENSIÓN'),
  ('\mExtension\M', 'Extensión'),
  ('\mVicerrectoria\M', 'Vicerrectoría'),
  ('\mVICERRECTORIA\M', 'VICERRECTORÍA'),
  ('\mformacion\M', 'formación'),
  ('\mFormacion\M', 'Formación'),
  ('\mFORMACION\M', 'FORMACIÓN'),
  ('\mTECNOLOGICA\M', 'TECNOLÓGICA'),
  ('\mTECNOLOGICO\M', 'TECNOLÓGICO'),
  ('\mCaracteristicas\M', 'Características'),
  ('\mEnergia\M', 'Energía'),
  ('consumo absoluto de energia electrica', 'consumo absoluto de energía eléctrica'),
  ('Consumo absoluto de energia electrica', 'Consumo absoluto de energía eléctrica'),
  ('\mPrestamos\M', 'Préstamos'),
  ('\mPrestamo\M', 'Préstamo'),
  ('(Tipo de) prestamo\M', '\1 préstamo'),
  ('\mPRESTAMOS\M', 'PRÉSTAMOS'),
  ('\mCreditos\M', 'Créditos'),
  ('\mCREDITOS\M', 'CRÉDITOS'),
  ('\mArticulos\M', 'Artículos'),
  ('\mCubiculo\M', 'Cubículo'),
  ('\mCubiculos\M', 'Cubículos'),
  ('\mMedicas\M', 'Médicas'),
  ('\mclinicos\M', 'clínicos'),
  ('\mOncologia\M', 'Oncología'),
  ('\mPeptidos\M', 'Péptidos'),
  ('\mGrafico\M', 'Gráfico'),
  ('Grafíco', 'Gráfico'),
  ('\mCatalogo\M', 'Catálogo'),
  ('\mMexico\M', 'México'),
  ('\mPasantias\M', 'Pasantías'),
  ('\mYariguies\M', 'Yariguíes'),
  ('\mAGROECOLOGIA\M', 'AGROECOLOGÍA'),
  ('\mlatinoamérica\M', 'Latinoamérica'),
  ('([Cc]ampus) bucaramanga\M', '\1 Bucaramanga'),
  ('acréditad', 'acreditad'),
  ('Acréditad', 'Acreditad'),
  ('ACRÉDITAD', 'ACREDITAD'),
  ('tecnólogic', 'tecnológic'),
  ('Tecnologíc', 'Tecnológic'),
  ('TECNOLÓGO', 'TECNÓLOGO'),
  ('\mferías\M', 'ferias'),
  ('\mFerías\M', 'Ferias'),
  ('\mestrategía\M', 'estrategia'),
  ('\mConvocatoría\M', 'Convocatoria'),
  ('\mAgropecuarías\M', 'Agropecuarias'),
  ('antímicrobian', 'antimicrobian'),
  ('\mPéru\M', 'Perú'),
  ('concovatorias', 'convocatorias'),
  ('Orotgados', 'Otorgados'),
  ('Exedentes', 'Excedentes'),
  ('Relacionaciones Nacionales', 'Relaciones Nacionales'),
  ('Cicncias', 'Ciencias'),
  ('PUBLCIACIONES', 'PUBLICACIONES'),
  ('particpaciones', 'participaciones'),
  ('desparacitación', 'desparasitación'),
  ('Desparacitación', 'Desparasitación'),
  ('\mcumplimento\M', 'cumplimiento'),
  ('\mCumplimento\M', 'Cumplimiento'),
  ('\mentrande\M', 'entrante'),
  ('Engagament', 'Engagement'),
  ('\mPatijane\M', 'Patinaje'),
  ('Costa RIca', 'Costa Rica'),
  ('[Aa]vance del ejecución', 'Avance de la ejecución'),
  ('según la convocatorias discriminados', 'según las convocatorias, discriminados'),
  ('Secciones de acceso a bases de datos', 'Sesiones de acceso a bases de datos'),
  ('enbases de datos', 'en bases de datos'),
  ('2020--1', '2020-1'),
  ('sector p\s+productivo', 'sector productivo'),
  ('Emprendimiento\s*Tutores vs', 'Emprendimiento: tutores vs'),
  ('juegosde', 'juegos de'),
  ('sitioweb', 'sitio web'),
  ('dedatos', 'de datos'),
  ('enprogramas', 'en programas'),
  ('co-creacióncon', 'co-creación con'),
  ('proyecciónsocial', 'proyección social'),
  ('Consultageneral', 'Consulta general'),
  ('Lecturaindividual', 'Lectura individual'),
  ('ajustarcolor', 'ajustar color'),
  ('algunasplataformas', 'algunas plataformas'),
  ('matemáticasmediante', 'matemáticas mediante'),
  ('buenasprácticas', 'buenas prácticas'),
  ('posicionamientocientífico', 'posicionamiento científico'),
  ('Conveniointerbibliotecario', 'Convenio interbibliotecario'),
  ('Oncología,Radiología', 'Oncología, Radiología'),
  ('\s*Versión del Word para comparar con la cifra vigente; queda oculta hasta que se revise\.', '');

create or replace function pg_temp.corregir(t text) returns text language plpgsql as $f$
declare r record;
begin
  -- Identificadores, rutas y correos no se tocan.
  if t is null or t ~ '^[a-z0-9_:.-]+$' or t ~ '^(https?://|/)[^[:space:]]*$' or t ~ '^[^[:space:]]+@[^[:space:]]+$' then
    return t;
  end if;
  for r in select busca, pone from pg_temp.ortografia order by n loop
    t := regexp_replace(t, r.busca, r.pone, 'g');
  end loop;
  return t;
end $f$;

create or replace function pg_temp.corregir_json(j jsonb) returns jsonb language plpgsql as $f$
begin
  case jsonb_typeof(j)
    when 'string' then
      return to_jsonb(pg_temp.corregir(j #>> '{}'));
    when 'array' then
      return coalesce((select jsonb_agg(pg_temp.corregir_json(e) order by i) from jsonb_array_elements(j) with ordinality as a(e, i)), '[]'::jsonb);
    when 'object' then
      -- Una clave con mayúsculas o espacios es el nombre de una categoría; las demás son internas.
      return coalesce((select jsonb_object_agg(case when k ~ '[ A-ZÁÉÍÓÚÑ]' then pg_temp.corregir(k) else k end, pg_temp.corregir_json(v)) from jsonb_each(j) as o(k, v)), '{}'::jsonb);
    else
      return j;
  end case;
end $f$;

do $mig$
declare
  c record;
  expr text;
  hechas int;
begin
  for c in
    select col.table_name, col.column_name, col.data_type, col.udt_name
    from information_schema.columns col
    join information_schema.tables t on t.table_schema = col.table_schema and t.table_name = col.table_name and t.table_type = 'BASE TABLE'
    where col.table_schema = 'public'
      and col.table_name like 'od\_%'
      and col.table_name not in ('od_bulletin_editions', 'od_publications', 'od_imports', 'od_analysis_prompts', 'od_saber_pro_results', 'od_saber_tyt_results')
      and (col.data_type in ('text', 'character varying', 'jsonb') or col.udt_name = '_text')
      and col.column_name !~ '(^|_)(key|keys|slug|ref|code|url|path|src|email|status|kind|type)$'
      and col.is_generated = 'NEVER'
    order by 1, 2
  loop
    expr := case
      when c.data_type = 'jsonb' then format('pg_temp.corregir_json(%I)', c.column_name)
      when c.udt_name = '_text' then format('(select coalesce(array_agg(pg_temp.corregir(x) order by i), ''{}'') from unnest(%I) with ordinality as u(x, i))', c.column_name)
      else format('pg_temp.corregir(%I)', c.column_name)
    end;
    begin
      execute format('update public.%I set %I = %s where %I is not null and %I is distinct from %s',
        c.table_name, c.column_name, expr, c.column_name, c.column_name, expr);
      get diagnostics hechas = row_count;
      if hechas > 0 then insert into pg_temp.cambios values (c.table_name, c.column_name, hechas, null); end if;
    exception when others then
      -- Alguna fila choca (p. ej. el nombre corregido ya existe): fila por fila.
      declare
        fila record;
        bien int := 0;
        mal int := 0;
        motivo text;
      begin
        for fila in execute format('select ctid as id from public.%I where %I is not null and %I is distinct from %s',
          c.table_name, c.column_name, c.column_name, expr) loop
          begin
            execute format('update public.%I set %I = %s where ctid = $1', c.table_name, c.column_name, expr) using fila.id;
            bien := bien + 1;
          exception when others then
            mal := mal + 1;
            motivo := sqlerrm;
          end;
        end loop;
        insert into pg_temp.cambios values (c.table_name, c.column_name, bien, case when mal > 0 then mal || ' sin corregir: ' || motivo end);
      end;
    end;
  end loop;
end $mig$;

select * from pg_temp.cambios order by tabla, columna;

commit;
