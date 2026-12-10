-- =============================================================================
-- PDI · 0307 · UDES en Cifras: sin secciones repetidas y en el orden del Word
--
-- 1. Columna «hidden»: un conjunto oculto no sale en el portal ni en el PDF,
--    pero conserva sus datos y se sigue editando en la intranet.
--    Para recuperar uno:  update public.od_breakdowns set hidden = false where key = '…';
-- 2. Oculta lo antiguo que el Word v7 reemplaza (88 elementos).
-- 3. Oculta las copias de un conjunto con el mismo título (queda la que tiene más filas).
-- 4. Muestra todos los conjuntos cargados del Word.
-- 5. Ordena las hojas de las plantillas del boletín como el Word; lo que solo
--    existe en UDES en Cifras va después.
--
-- No borra nada. Idempotente. Requiere 0306.
-- =============================================================================

alter table public.od_breakdowns add column if not exists hidden boolean not null default false;
alter table public.od_indicators add column if not exists hidden boolean not null default false;
alter table public.od_heatmaps   add column if not exists hidden boolean not null default false;
alter table public.od_free_sets  add column if not exists hidden boolean not null default false;

-- 2. Lo antiguo reemplazado --------------------------------------------------

update public.od_breakdowns d set hidden = true
from public.od_reports r, public.od_periods p, (values
    ('oferta-academica', 'oferta-academica-de-programas-academicos-2020-vs'), -- Oferta Académica de programas académicos 2020 vs 2025
    ('poblacional', 'historico-de-la-poblacion-por-nivel-de-formacion'), -- Histórico de la población por nivel de formación
    ('poblacional', 'nivel'), -- Matrícula por nivel de formación
    ('poblacional', 'poblacion-estudiantil-por-modalidad'), -- Población estudiantil por modalidad
    ('poblacional', 'modalidad'), -- Matrícula por modalidad
    ('poblacional', 'estudiantes-inscritos-2020-1-a-2026-1'), -- Estudiantes inscritos 2020-1 a 2026-1
    ('poblacional', 'estudiantes-admitidos-2020-1-a-2026-1'), -- Estudiantes admitidos 2020-1 a 2026-1
    ('poblacional', 'estudiantes-de-primer-curso-periodo-2020-1-a-202'), -- Estudiantes de primer curso Período 2020-1 a 2026-1
    ('poblacional', 'contratacion-profesoral-2020-1-a-2026-1'), -- Contratación profesoral 2020-1 a 2026-1
    ('poblacional', 'distribucion-planta-docente-por-nivel-de-formaci'), -- Distribución planta docente por nivel de formacion
    ('poblacional', 'distribucion-planta-docente-por-nivel-de-formaci-2'), -- Distribución planta docente por nivel de formación 2020-1 a 2026-1
    ('poblacional', 'relacion-estudiante-profesor'), -- Relación Estudiante/Profesor (PROFESORES TC+MT, ANUAL+INDEFINIDOS)
    ('poblacional', 'graduados-de-pregrado'), -- Graduados de pregrado y posgrados
    ('poblacional', 'actividades-y-participaciones-de-graduados-en-ch'), -- Actividades y participaciones de graduados en charlas 2021 a 2026
    ('poblacional', 'indice-de-empleabilidad-udes-vs-nacional-segun-o'), -- Indice de empleabilidad UDES vs Nacional según OLE por año de vinculación
    ('permanencia', 'tendencia-de-la-desercion-tecnologica-udes-y-ref'), -- Tendencia de la deserción Tecnológica: UDES y referente nacional
    ('permanencia', 'tendencia-de-la-desercion-en-especializaciones-b'), -- Tendencia de la deserción en especializaciones: Bucaramanga y UDES
    ('permanencia', 'tendencia-de-la-desercion-en-maestrias-bucaraman'), -- Tendencia de la deserción en maestrías: Bucaramanga y UDES
    ('ensenanza', 'consultas-a-bases-de-datos-por-estudiantes-y-pro'), -- Consultas a bases de datos por estudiantes y profesores
    ('ensenanza', 'secciones-de-acceso-a-bases-de-datos-por-tipo-de'), -- Secciones de acceso a bases de datos por tipo de usuario
    ('ensenanza', 'paginas-visitadas-enbases-de-datos-por-tipo-de-u'), -- Páginas visitadas en bases de datos por tipo de usuario
    ('ensenanza', 'prestamos-libros-estudiantes-y-profesores'), -- Prestamos libros estudiantes y profesores
    ('extension', 'distribucion-de-participantes-en-educacion-conti'), -- Distribución de participantes en Educación Continuada según perfil (2020-2025)
    ('extension', 'ingresos-por-ano-eventos-educacion-continua'), -- Ingresos por año - Eventos educación continua
    ('extension', 'fase-ruta-de-emprendimiento-comunidad'), -- Fase ruta de emprendimiento - comunidad
    ('extension', 'participacion-de-mentores-vs-estudiantes-en-ruta'), -- Participación de mentores vs estudiantes en ruta
    ('extension', 'ruta-rugee-emprendimiento'), -- Ruta Rugee – Programa de Mentoría emprendimiento Tutores VS Estudiantes por Año
    ('extension', 'estudiantes-y-mentores-en-concovatorias-de-empre'), -- Estudiantes y mentores en concovatorias de emprendimiento
    ('extension', 'emprendedores-y-mentores-en-convocatorias-2020-2'), -- Emprendedores y mentores en convocatorias 2020-2025
    ('extension', 'acciones-culturales'), -- Acciones Culturales
    ('extension', 'participacion-de-actores-en-actividades-cultural'), -- Participación de actores en actividades culturales
    ('extension', 'horas-asignadas-a-profesores'), -- Horas asignadas a profesores en actividades de gestión cultural
    ('extension', 'proyectos-programas-y-estrategias-sociales'), -- Proyectos de proyección social y productiva
    ('extension', 'numero-de-beneficiarios'), -- Numero de beneficiarios
    ('extension', 'participacion-de-actores-en-proyectos-de-proyecc'), -- Participación de actores en proyectos de proyección social y productiva
    ('extension', 'numero-de-profesores-y-horas-asignadas'), -- Numero de profesores y horas asignadas
    ('extension', 'numero-de-actividades-de-dialogos-udes'), -- Numero de Actividades de Diálogos UDES
    ('extension', 'numero-de-participantes-dialogos-udes'), -- Numero de participantes Diálogos UDES
    ('extension', 'publicaciones-en-micrositio-web'), -- Publicaciones en micrositio web
    ('extension', 'proyectos-estrategicos-y-territoriales'), -- Proyectos estratégicos y territoriales
    ('extension', 'se-clinica-veterinaria-2022-a-2026-1'), -- SE - Clínica Veterinaria 2022 a 2026-1
    ('extension', 'evolucion-de-las-visualizaciones-miles-redes-soc'), -- Evolución de las visualizaciones (miles) - Redes sociales Agencia In House
    ('extension', 'evolucion-de-las-publicaciones-redes-sociales-ag'), -- Evolución de las publicaciones - Redes sociales - Agencia In House
    ('extension', 'laboratorio-de-audio-voice'), -- Laboratorio de Audio - Voice
    ('investigacion', 'publicaciones-por-tipo-de-colaboracion'), -- Publicaciones por tipo de colaboración
    ('investigacion', 'publicaciones-indexadas-en-scopus-por-cuartiles'), -- Publicaciones indexadas en Scopus por cuartiles
    ('investigacion', 'publicaciones-indexadas-en-scopus-por-campus'), -- Publicaciones indexadas en Scopus por Campus
    ('investigacion', 'productos-de-formacion-de-recurso-humano-para-la'), -- Productos de formación de recurso humano para la CTeI grupos de investigación
    ('investigacion', 'participacion-de-estudiantes-en-semilleros-de-in'), -- Participación de estudiantes en semilleros de investigación
    ('investigacion', 'semilleros-de-investigacion-formalizados-2020-20'), -- Semilleros de investigación formalizados 2020 - 2025
    ('investigacion', 'estudiantes-vinculados-con-productos-de-proyecto'), -- Estudiantes vinculados con productos de proyectos de investigación
    ('investigacion', 'estudiantes-vinculados-con-productos-de-proyecto-2'), -- Estudiantes vinculados con productos de proyectos de investigación
    ('investigacion', 'historico-de-estudiantes-con-trabajos-de-grado'), -- Histórico de estudiantes con trabajos de grado
    ('investigacion', 'historico-de-proyectos-de-investigacion-internos'), -- Histórico de proyectos de investigación internos, incluyendo financiación, fuente de recursos y, cuando aplique, tasas de éxito en convocatorias.
    ('plan-desarrollo', 'avance-del-ejecucion-del-presupuesto-de-pdi-2019'), -- Avance del ejecución del presupuesto de PDI 2019-2023
    ('plan-desarrollo', 'pilar'), -- Avance por pilar
    ('bienestar-institucional', 'numero-de-actividades-realizadas-por-estrategia'), -- Numero de actividades realizadas por estrategia
    ('bienestar-institucional', 'participacion-de-estudiantes-en-actividades-de-b'), -- Participaciones de Estudiantes en Actividades de Bienestar
    ('bienestar-institucional', 'profesores-que-participan-por-estrategia-y-ano'), -- Profesores que participan por estrategia y año
    ('bienestar-institucional', 'participacion-de-administrativos-por-estrategia'), -- Participación de administrativos por estrategia
    ('bienestar-institucional', 'participacion-de-administrativos-en-actividades-') -- Participación de administrativos en actividades de bienestar por estrategía
) as v(informe, clave)
where d.report_id = r.id and r.period_id = p.id and p.is_current
  and r.slug = v.informe and d.key = v.clave;

update public.od_indicators d set hidden = true
from public.od_reports r, public.od_periods p, (values
    ('extension', 'proyectos-programas-y-estrategias-sociales'), -- Proyectos, programas y estrategias sociales
    ('extension', 'beneficiarios-de-proyectos-de-extension'), -- Beneficiarios de proyectos de extensión
    ('extension', 'participacion-de-estudiantes-en-actividades-o-pr'), -- Participación de estudiantes en actividades o proyectos de extensión
    ('extension', 'numero-de-profesores-proyeccion-social'), -- Número de profesores proyección social
    ('extension', 'publicaciones-en-micrositio-web'), -- Publicaciones en micrositio web
    ('internacionalizacion', 'movilidad-saliente-presencial'), -- Movilidad Estudiantes Saliente Presencial
    ('internacionalizacion', 'movilidad-saliente-virtual'), -- Movilidad Estudiantes Saliente Virtual
    ('internacionalizacion', 'movilidad-entrante-presencial'), -- Movilidad Estudiantes Entrante Presencial
    ('internacionalizacion', 'profesores-saliente-presencial'), -- Profesores Saliente Presencial
    ('internacionalizacion', 'profesores-salientes-virtuales'), -- Profesores Salientes Virtuales
    ('internacionalizacion', 'movilidad-profesores-entrantes'), -- Movilidad Profesores Entrantes Presenciales
    ('internacionalizacion', 'movilidad-profesores-entrantes-virtuales') -- Movilidad Profesores Entrantes Virtuales
) as v(informe, clave)
where d.report_id = r.id and r.period_id = p.id and p.is_current
  and r.slug = v.informe and d.key = v.clave;

update public.od_heatmaps d set hidden = true
from public.od_reports r, public.od_periods p, (values
    ('poblacional', 'graduados-destacados'), -- Graduados destacados
    ('ensenanza', 'tipo-de-prestamo-de-recursos-de-la-biblioteca'), -- Tipo de préstamo de recursos de la biblioteca
    ('extension', 'distribucion-del-portafolio-tecnologico-instituc'), -- Distribución del portafolio tecnológico institucional según tipo de desarrollo y nivel de madurez tecnológica (TRL). (2020 – 2025)
    ('extension', 'resultados-de-los-procesos-de-maduracion-tecnolo'), -- Resultados de los procesos de maduración tecnológica del portafolio institucional
    ('extension', 'estado-de-transferencia-de-los-desarrollos-tecno'), -- Estado de Transferencia de los desarrollos tecnólogicos institucionales
    ('plan-desarrollo', 'resultados-de-cumplimento-global-por-eje'), -- Resultados de cumplimento global por eje
    ('plan-desarrollo', 'pilar-anio') -- Avance por pilar y año
) as v(informe, clave)
where d.report_id = r.id and r.period_id = p.id and p.is_current
  and r.slug = v.informe and d.key = v.clave;

update public.od_free_sets d set hidden = true
from public.od_reports r, public.od_periods p, (values
    ('oferta-academica', 'no-de-programas-academicos-ofertados-en-la-udes'), -- No de programas académicos ofertados en la UDES
    ('poblacional', 'talleres-y-charlas-con-graduados'), -- Talleres y charlas con graduados
    ('ensenanza', 'recursos-bibliograficos-fisicos'), -- Recursos bibliográficos físicos
    ('ensenanza', 'base-de-datos-odilo-recursos-por-formato'), -- Base de datos ODILO – Recursos por formato
    ('extension', 'ruta-rugee'), -- Ruta RUGEE
    ('extension', 'gestion-cultural'), -- Gestión cultural
    ('extension', 'proyectos-estrategicos-y-territoriales'), -- Proyectos estratégicos y territoriales
    ('plan-desarrollo', 'resultados-de-cumplimento-global-por-eje') -- Resultados de cumplimento global por eje
) as v(informe, clave)
where d.report_id = r.id and r.period_id = p.id and p.is_current
  and r.slug = v.informe and d.key = v.clave;

-- 3. Copias con el mismo título ----------------------------------------------

with copias as (
  select f.id, row_number() over (
    partition by f.report_id, lower(btrim(f.title))
    order by (select count(*) from public.od_free_set_rows x where x.set_id = f.id) desc, f.updated_at desc
  ) as n
  from public.od_free_sets f
  join public.od_reports r on r.id = f.report_id
  join public.od_periods p on p.id = r.period_id and p.is_current
  where f.key not like 'w7-%' and not f.hidden
)
update public.od_free_sets f set hidden = true from copias c where c.id = f.id and c.n > 1;

-- 4. Los conjuntos del Word, a la vista --------------------------------------

update public.od_report_blocks b set visible = true
from public.od_free_sets f
join public.od_reports r on r.id = f.report_id
join public.od_periods p on p.id = r.period_id and p.is_current
where b.ref_id = f.id and b.kind = 'libre' and f.key like 'w7-%';

-- 5. Orden del Word en las plantillas del boletín ----------------------------

do $mig$
declare
  orden constant jsonb := $j${"oferta-academica":["libre:w7-n-de-programas-academicos-ofertados-2020-1-a-202","libre:oferta-academica-de-programas-2020-vs-2025"],"poblacional":["libre:w7-historico-de-la-poblacion-por-nivel-academico","libre:w7-historico-de-la-poblacion-por-nivel-de-formacion","libre:w7-poblacion-estudiantil-por-modalidad-2020-1-a-202","libre:w7-estudiantes-inscritos-2020-1-a-2026-1","libre:w7-estudiantes-admitidos-2020-1-a-2026-1","libre:w7-estudiantes-de-primer-curso-periodo-2020-1-a-202","libre:w7-contratacion-profesoral-2020-1-a-2026-1","libre:w7-distribucion-planta-docente-por-nivel-de-formaci","desglose:distribucion-planta-docente-por-categoria-escala","libre:distribucion-de-horas-en-actividades-misionales-","libre:distribucion-de-horas-en-actividades-misionales--2","libre:distribucion-de-horas-en-actividades-misionales--3","libre:distribucion-de-horas-en-actividades-misionales--4","libre:w7-relacion-estudiante-docente-2021-1-a-2026-1","libre:w7-graduados-por-nivel-academico","desglose:graduados-por-nivel-de-formacion","desglose:graduados-por-modalidad","desglose:graduados-con-distincion-cum-laude-y-suma-cum-la","libre:w7-acciones-para-el-fortalecimiento-de-la-insercion","desglose:asistentes-a-ferias-de-empleo","libre:w7-graduados-destacados-1","libre:w7-graduados-destacados-2","mapa:origen-de-los-estudiantes","calor:evolucion-de-la-distribucion-de-horas-en-funcion","libre:indice-de-empleabilidad-2","desglose:indice-de-empleabilidad-udes-medicion-interna-en"],"permanencia":["desglose:desercion-en-el-nivel-universitario-tendencia-de","libre:w7-tendencia-de-la-desercion-tecnologica-udes-y-ref","desglose:matricula-y-desercion-en-programas-tecnologicos-","desglose:tendencia-por-nivel-de-formacion","libre:w7-tendencia-de-la-desercion-en-especializaciones-b","libre:w7-tendencia-de-la-desercion-en-maestrias-bucaraman","libre:w7-doctorados-matriculados-y-tasa-de-desercion-udes","desglose:cantidad-de-creditos-a-estudiantes","desglose:apoyos-posgraduales-maestrias-y-doctorados","desglose:relacion-de-horas-aprobadas-en-nomina-para-apoyo","tuberia:desercion-acumulada-por-cohorte-segun-horizonte-","tuberia:desercion-acumulada-por-cohorte-segun-horizonte--2","libre:historico-del-ultimo-porcentaje-acumulado-de-des","desglose:historico-del-ultimo-porcentaje-acumulado-de-des","desglose:relacion-de-las-entidades-que-realizan-creditos-","desglose:cantidad-de-becas-y-apoyos-economicos-realizados"],"bienestar-institucional":["libre:w7-numero-de-actividades-realizadas-por-estrategia-","libre:w7-numero-de-participaciones-de-estudiantes-por-est","libre:w7-numero-de-participaciones-de-profesores-por-estr","libre:w7-numero-de-participaciones-de-administrativos-por","desglose:actividad-fisica","desglose:frecuencia-actividad","desglose:disciplina-artistica","desglose:financiacion-matricula"],"ensenanza":["libre:w7-biblioteca-1","libre:w7-biblioteca-2","libre:w7-biblioteca-3","libre:w7-biblioteca-4","libre:w7-biblioteca-5","libre:w7-recursos-bibliograficos-fisicos-campus-bucaraman","libre:red-unired-e-instituciones-aliadas","libre:w7-base-de-datos-odilo-recursos-por-formato","libre:herramientas-de-accesibilidad-digital-para-la-in","libre:distribucion-de-espacios-y-recursos-de-bibliotec","libre:recursos-digitales-y-tecnologicos-disponibles-pa","calor:recursos-digitales-y-tecnologicos-disponibles-pa","calor:resultados-saber-pro-historico","libre:comparacion-del-desempeno-de-la-universidad-de-s"],"extension":["libre:w7-educacion-continua-distribucion-de-participantes","calor:numero-de-eventos-educon","libre:w7-ingresos-por-ano-eventos-educacion-continua-2020","libre:w7-desarrollos-tecnologicos","libre:w7-resultados-de-los-procesos-de-maduracion-tecnolo-1","libre:w7-resultados-de-los-procesos-de-maduracion-tecnolo-2","libre:w7-ruta-rugee-emprendimiento-1","libre:w7-ruta-rugee-emprendimiento-2","libre:w7-mentorias-participacion-de-emprendedores","libre:w7-gestion-cultural-1","libre:w7-gestion-cultural-2","libre:w7-gestion-cultural-3","libre:w7-gestion-cultural-4","libre:w7-gestion-cultural-5","libre:w7-gestion-cultural-6","libre:w7-gestion-cultural-7","libre:w7-gestion-cultural-8","libre:w7-gestion-cultural-9","libre:w7-gestion-cultural-10","libre:w7-gestion-cultural-11","libre:w7-gestion-cultural-12","libre:w7-proyectos-estrategicos-y-territoriales","libre:propuestas-formuladas-y-recursos-gestionados","libre:portafolio-vigente-de-servicios-de-extension","libre:capacidades-de-infraestructura-para-la-extension","libre:w7-se-clinica-veterinaria-2022-a-2026-1","desglose:se-laboratorio-biomol-2022-a-2026-1","libre:w7-evolucion-de-las-visualizaciones-miles-redes-soc","libre:w7-evolucion-de-la-interaccion-redes-sociales-agenc","libre:w7-evolucion-de-las-publicaciones-redes-sociales-ag","libre:w7-interaccion-por-publicacion-redes-sociales-agenc","libre:w7-laboratorio-de-audio-voice","desglose:consultorio-juridico-y-centro-de-conciliacion","libre:w7-comparativo-consultorio-juridico-vs-centro-de-co","desglose:relacionamiento-y-co-creacion-con-empresas-organ","calor:udes-radio","desglose:emisiones-programa-radial-somos-udes"],"investigacion":["libre:w7-publicaciones-por-tipo-de-colaboracion","libre:w7-publicaciones-indexadas-en-scopus-por-cuartiles","libre:w7-publicaciones-indexadas-en-scopus-por-campus","desglose:publicaciones-indexadas-en-scopus-por-campus-buc","libre:w7-investigadores-udes-con-mayor-numero-de-document","desglose:productos-de-generacion-de-nuevo-conocimiento","desglose:productos-de-desarrollo-tecnologico-e-innovacion","libre:w7-productos-de-formacion-de-recurso-humano-para-la","desglose:productos-de-apropiacion-social-del-conocimiento","historico:historico-de-investigadores-udes","historico:historico-de-los-grupos-de-investigacion-categor","libre:w7-historico-investigadores-categorizados-por-minci","libre:w7-participacion-de-estudiantes-en-semilleros-de-in","libre:w7-numero-de-articulos-con-participacion-de-estudia","libre:w7-articulos-scopus-con-estudiantes-co-autores-por-","libre:w7-historico-de-estudiantes-con-trabajos-de-grado","desglose:historico-de-jovenes-investigadores","libre:w7-historico-de-proyectos-de-investigacion-internos","libre:w7-historico-proyectos-externos-en-ejecucion","libre:w7-movilizacion-de-recursos-por-tipo-de-financiador","libre:w7-postulaciones-aprobadas-dinero-comprometido-por-","libre:w7-capacidades-de-infraestructura-para-la-investiga","libre:w7-distribucion-por-laboratorio-y-facultad-1","libre:w7-distribucion-por-laboratorio-y-facultad-2","libre:investigadores-udes-con-mayor-numero-de-document","libre:evolucion-de-la-proporcion-de-grupos-en-categori","calor:convocatorias-y-proyectos-internos-udes","libre:profesores-investigadores-udes-por-facultad-y-ti","libre:historico-grupos-de-investigacion-udes"],"internacionalizacion":["libre:w7-movilidad-profesores-nacional-e-internacional","libre:w7-movilidad-estudiantes-nacional-e-internacional","libre:w7-movilidad-estudiantes-salientes-nacional-e-inter","libre:w7-movilidad-estudiantes-salientes-presencial-y-vir","libre:w7-movilidad-estudiantes-entrantes-nacional-e-inter","libre:w7-movilidad-estudiantes-entrantes-presencial-y-vir","libre:w7-movilidad-profesores-salientes-nacional-e-intern","libre:w7-movilidad-profesores-salientes-presencial-y-virt","libre:w7-movilidad-profesores-entrantes-nacional-e-intern","libre:w7-movilidad-profesores-entrantes-presencial-y-virt","libre:w7-convenios-de-cooperacion-por-region-203-convenio","desglose:convenios-activos-por-pais-top-10-2025","desglose:convenios-de-doble-titulacion-y-o-proyectos-de-c","desglose:caracteristicas-de-la-cooperacion-o-interaccion","mapa:origen-movilidad-entrande-estudiantes","mapa:destino-de-movilidad-profesores-salientes","mapa:movilidad-saliente-estudiantes","mapa:movilidad-entrante-estudiantes","mapa:mapa-de-convenios-udes"],"plan-desarrollo":["libre:w7-resultados-globales-del-pdi-2019-2023-nivel-de-c","libre:w7-avance-del-ejecucion-del-presupuesto-de-pdi-2019","libre:w7-cumplimiento-porcentual-por-pilar-del-pdi-2024-2"],"sostenible":["libre:energia-adquirida-segun-el-tipo-de-consumo","libre:energia-generada-segun-el-tipo-de-consumo","libre:consumo-de-agua-segun-su-tipo-de-consumo","desglose:gestion-de-residuos-del-campus-bucaramanga"]}$j$::jsonb;
  boletin record;
  informe jsonb;
  nuevos jsonb;
  hojas jsonb;
begin
  for boletin in
    select bu.id, bu.period_id, bu.settings
    from public.od_bulletins bu
    join public.od_periods p on p.id = bu.period_id and p.is_current
    where jsonb_typeof(bu.settings->'reports') = 'array'
  loop
    nuevos := '[]'::jsonb;
    for informe in select e from jsonb_array_elements(boletin.settings->'reports') with ordinality as t(e, n) order by n loop
      if orden ? (informe->>'slug') then
        with deseado as (
          select w.k, w.i from jsonb_array_elements_text(orden->(informe->>'slug')) with ordinality as w(k, i)
        ),
        guardado as (
          select s.e, s.m, split_part(s.e->>'ref', ':', 1) || ':' || split_part(s.e->>'ref', ':', 2) as k
          from jsonb_array_elements(coalesce(informe->'datasets', '[]'::jsonb)) with ordinality as s(e, m)
        ),
        faltan as (
          select jsonb_build_object('ref', d.k || ':' || (f.views->0->>'key'), 'include', true) as e, d.i as pos
          from deseado d
          join public.od_free_sets f on f.key = split_part(d.k, ':', 2)
          join public.od_reports r on r.id = f.report_id and r.period_id = boletin.period_id and r.slug = informe->>'slug'
          where d.k like 'libre:w7-%' and not exists (select 1 from guardado g where g.k = d.k)
        ),
        todo as (
          select g.e, coalesce(d.i, 100000 + g.m) as pos from guardado g left join deseado d on d.k = g.k
          union all
          select e, pos from faltan
        )
        select coalesce(jsonb_agg(e order by pos), '[]'::jsonb) into hojas from todo;
        informe := jsonb_set(informe, '{datasets}', hojas, true);
      end if;
      nuevos := nuevos || jsonb_build_array(informe);
    end loop;
    update public.od_bulletins set settings = jsonb_set(boletin.settings, '{reports}', nuevos) where id = boletin.id;
  end loop;
end $mig$;

notify pgrst, 'reload schema';

select
  (select count(*) from public.od_breakdowns where hidden)
  + (select count(*) from public.od_indicators where hidden)
  + (select count(*) from public.od_heatmaps where hidden)
  + (select count(*) from public.od_free_sets where hidden) as elementos_ocultos,
  (select count(*) from public.od_bulletins bu join public.od_periods p on p.id = bu.period_id and p.is_current) as boletines_revisados;
