# Informes Institucionales (informes de gestión)

Portal interno donde decanaturas, vicerrectorías, rectorías de campus y la Rectoría General arman su informe de gestión anual sobre las plantillas A–D de `Informes Institucionales/Plantillas 2026`. Un ciclo por año y unidad con el mismo recorrido del reporte de rankings THE (0149): **abrir → diligenciar → enviar → aprobar/devolver**, más **consolidar** (cada nivel recibe lo aprobado del de abajo) y **exportar** (vista A4 / PDF).

Maqueta aprobada (comportamiento y diseño de referencia): `docs/informes/maqueta-informes.html` (artifact https://claude.ai/artifact/QPxm2ALBT9MAc1rmcm8rtD). Ruta: `/admin/informes-gestion/:seccion?`. Pantalla de roles: `informes`.

## Decisiones cerradas
1. **Cifras vivas mientras se escribe, foto al enviar.** Una cifra con fuente automática (UDES en Cifras, PDI/indicadores) se lee en vivo. Si cambia desde que la unidad la revisó, el editor avisa «cambió de X a Y» y la unidad la acepta. Al **enviar** (`informe_enviar`) el servidor guarda la foto (valor, fuente, fecha) y desde ahí el informe no cambia. Si Planeación lo devuelve (`back`), las cifras vuelven a ser vivas. Aprobado = congelado.
2. **Fuentes propias.** Cada cifra puede venir de: `auto` (UDES en Cifras), `pdi` (indicador del PDI), `aportes` (informes aprobados de unidades de abajo), `excel` (carga propia), `manual`, `url`. `excel`, `manual` y `url` exigen **nombre de la fuente** y se marcan «fuente propia». Planeación fija por ciclo cuántos datos propios por sección (por defecto 3) y si exige fuente y pilar del PDI.
3. **Qué justifica la unidad lo fija Planeación** por ciclo y plantilla (`informe_requisitos`): `justificar` (cifra bloqueada, con una línea de justificación obligatoria), `sugerido`, `no`.
4. **Narrativa con cifras enlazadas.** El texto usa tokens `[[clave]]` (clave de cifra, p. ej. `[[matric]]`). Se resuelven al valor vivo (o a la foto si el informe está enviado/aprobado). Las cifras escritas a mano en el texto generan una advertencia. Un `[corchete simple]` o «ejemplo:» se trata como texto de plantilla sin reemplazar (advertencia). Lógica pura en `tokens.ts`.
5. **Roles ya existentes** (`unit_members`, 0057): jefe=**Gestor** (diligencia y envía), editor=**Contribuyente** (diligencia), visor=**Consulta** (ve). Planeación y la administración leen y escriben todo, aprueban y devuelven. Quien aprueba o devuelve: solo Planeación. Lo hace cumplir un disparador, no solo la interfaz (patrón de `ranking_responses_guard`).
6. **PDF oficial** con el motor del boletín (`src/modules/boletin`); Word es copia editable, sin garantía de diseño.
7. **Pilo aprende** (función `pilo-informes`): se capacita con los informes 2025 ya escritos y aprende de lo que cada unidad redacta y Planeación aprueba. Solo lo **aprobado** entra al corpus. Nunca escribe cifras: usa tokens `[[clave]]`; nunca aprueba ni envía.

## Datos (migración 0153, tablas `informe_*`)
| Tabla | Guarda |
| --- | --- |
| `informe_ciclos` | `anio` (único), `nombre`, `fecha_limite`, `corte`, `estado` (preparacion \| abierto \| cerrado), `config` jsonb `{limite_propios, exigir_fuente, exigir_pilar}` |
| `informe_requisitos` | `ciclo_id`, `plantilla` (A–D), `clave` (cifra), `condicion` (justificar \| sugerido \| no) |
| `informe_instancias` | `ciclo_id`, `unit_id`, `plantilla` (A–D), `estado` (draft \| sent \| ok \| back), `nota_revision`, `enviado_en/por`, `aprobado_en/por`, `campus_id` (0272); único (`ciclo_id`,`unit_id`,`campus_id`, el nulo cuenta como un valor) |
| `informe_secciones` | `instancia_id`, `clave` (`s1`…), `orden`, `contenido` jsonb (texto con tokens, filas de metas, logros, etc. según el tipo), `listo` bool |
| `informe_cifras` | `instancia_id`, `clave`, `etiqueta`, `fuente_tipo`, `fuente_nombre`, `valor` (solo excel/manual), `unidad`, `meta`, `anterior`, `incluida`, `justificacion`, `propia`, `pilar`, `visto` (último valor aceptado), y la foto: `foto_valor`, `foto_en`, `foto_fuente` |
| `informe_fuentes` | catálogo de fuentes (`clave`, `nombre`, `tipo`, `consulta` jsonb, `activa`) |
| `informe_anexos` | `instancia_id`, `n`, `nombre`, `tipo` (archivo \| url), `ruta`, `descripcion`; bucket privado `informe-anexos` («<unidad>/<instancia>/<archivo>») |
| `informe_revisiones` | `instancia_id`, `seccion_clave` (opcional), `decision` (aprobado \| devuelto), `nota`, `por`, `en` |
| `informe_ejemplos` | corpus de Pilo: `origen` (informe2025 \| aprobado), `anio`, `plantilla`, `seccion_tipo`, `unidad_nombre`, `titulo`, `texto`, `hash` único, `aprobado` |
| `informe_aprendizaje` | `instancia_id`, `seccion_clave`, `borrador_pilo`, `final_unidad`, `creado_en` (cuánto cambió la unidad lo que Pilo escribió) |

Funciones (SECURITY DEFINER donde haga falta, `search_path` fijo): `informe_abrir(p_ciclo, p_unit, p_plantilla)`, `informe_guardar_seccion(p_instancia, p_clave, p_contenido jsonb, p_listo bool)`, `informe_guardar_cifra(...)`, `informe_enviar(p_instancia)` (toma la foto en el servidor; las cifras `excel`/`manual` conservan su valor), `informe_cambiar_estado(p_instancia, p_a, p_nota)` (sent→ok|back, ok→back, back→draft), `informe_consolidado(p_instancia)` (secciones aprobadas de las unidades hijas, para el consolidador).

## Pilo (función `pilo-informes`)
Solo con sesión. Acciones: `estado`, `redactar {instancia_id, seccion_clave, instruccion?}` → `{texto con tokens, usadas, ejemplos_usados, avisos}`, `mejorar {texto, objetivo}`, `aprender {instancia_id}` (solo Planeación, copia lo aprobado al corpus), `ingerir {anio, plantilla?, archivos:[{nombre, unidad?, secciones:[{titulo, texto}]}]}` (solo Planeación), `corpus {}` (lo que Pilo aprendió: conteos y perfil de estilo por tipo de sección). Mismo proveedor de IA que `pilo-rankingsod`.

## Plantillas (en `plantillas.ts`)
A Decanatura (10 secciones), B Vicerrectoría u oficina (9), C Rectoría de campus (8), D Rectoría General (8). Tipos de sección: `narr`, `pdi`, `metas`, `dim`, `matriz`, `filas`, `logros`, `evid`, `anexos`. Las secciones y sus claves salen de la maqueta (`TPL`).

## Pantallas (`InformesAdmin`)
Tablero del ciclo (Planeación) · Mi informe (editor) · Revisión (Planeación) · Consolidador (campus y rectoría) · Capacitación de Pilo (Planeación) · Vista del informe (Carta, A4 y PDF).

## Reglas de trabajo
Sin commit. No se aplican migraciones ni se despliegan funciones (lo hace el usuario). Todo DELETE lleva WHERE (safeupdate, 0095). Solo tema claro. Textos en español. Pruebas con Vitest.

## Mejoras del módulo (migración 0279)

Todo lo de abajo vive en `supabase/migrations/0279_informes_mejoras.sql` (idempotente; pruebas en `tests/informes/sql-mejoras.test.ts`), en `mejoras-datos.ts` (acceso a Supabase) y `mejoras-logica.ts` (lógica pura, con pruebas). Despliegue: `bash supabase/actualizar-informes-mejoras.sh`.

1. **Responsables de cada informe.** Planeación asigna desde el Tablero a quién escribe el informe de cada unidad, con su propio usuario: Gestor (`jefe`, diligencia y envía), Contribuyente (`editor`, diligencia) o Consulta (`visor`). Se apoya en `unit_members`; cada asignación deja una fila en `informe_responsables_log` con el papel que la persona tenía antes, así «Restablecer responsables» deshace solo lo asignado desde Informes y no toca a nadie más. Funciones: `informe_responsables`, `informe_buscar_personas`, `informe_asignar_responsable`, `informe_quitar_responsable`, `informe_responsables_restablecer` (todas solo `informe_gestiona()`).
2. **Restablecer la estructura.** `informe_estructura_restablecer(ciclo, plantilla)`: con el ciclo en preparación borra los ajustes (orden, títulos, secciones libres y lo escrito en ellas); con el ciclo abierto o cerrado no se puede borrar nada (0276), así que reactiva las secciones y las vuelve a abrir a la unidad. «Evidencias y fuentes de verificación» no se puede desactivar nunca.
3. **Estructuras de informe propias.** Además de A–D, Planeación crea estructuras `X1`, `X2`… (`informe_estructuras`, secciones en jsonb, clave `s1…` por posición) para oficinas específicas o generales (p. ej. Planeación Institucional) y elige qué oficinas pueden usar cada plantilla (`informe_plantilla_unidades`; sin filas, todas). `plantillas.ts` las registra en runtime (`registrarEstructuras`, `LETRAS` viva): el resto del módulo las trata como cualquier plantilla. Con informes abiertos una estructura solo cambia nombre, descripción o `activa`; las secciones se cambian duplicándola. Pilo (`pilo-informes`) también las entiende.
4. **Alineación estratégica por pilar** (sección `pdi`): se elige un pilar y se redacta el aporte de la oficina a ese pilar, con las acciones que se articulan con él y, en cada acción, tablas o gráficos (`contenido.alineacion`; los informes anteriores con `pilares` + `texto` se conservan).
5. **Resultados y evidencias** (sección `dim`): primero el selector de criterios a los que la oficina reporta (ninguno es obligatorio; `contenido.criterios_reporta`). Cada indicador es de tipo **Cifra** (actual, anterior, meta) o **Acciones** (descripción, qué se ha hecho, cuándo se plantea su finalización, proyección en texto y número). Lo que Planeación marcó como «Justificar» o pidió como dato requerido sigue exigiéndose al enviar. Los Aportes siguen libres y Logros e innovaciones no cambia.
6. **Evidencias y fuentes de verificación: obligatorias.** Toda estructura la lleva (C y D ganaron la sección `s9`; las propias reciben una si falta) y `informe_validar_envio` no deja enviar sin al menos un anexo (archivo o enlace).
7. **Administración en Mi informe: solo ver.** Quien gestiona abre desde Mi informe el informe de cualquier unidad y sede («Ver el informe de…») en solo lectura; escribe quien trabaja en la unidad y Planeación aprueba o devuelve en Revisión. (La restricción es de la pantalla: la base sigue permitiendo a Planeación escribir.)

## Objetivos y metas desde los indicadores del programa (migración 0165)
En la sección `metas` de un informe cuya unidad es un **programa** (o una **facultad**, que suma los de sus programas) las filas no se escriben: salen de lo que el programa seleccionó en Impacto.
- **Qué entra:** fichas adoptadas (`imp_adoptions` activas, publicadas) y indicadores propios (`imp_indicators.program_id`, no retirados), por cada sede donde el programa se ofrece. Quedan fuera los que el programa solo consulta (`program_reports = false`) y los medidos en pesos (el dinero sigue cerrado).
- **Cómo:** `informe_metas_sincronizar(p_instancia)` (la llama el editor al abrir, solo con el informe en borrador o devuelto y para quien puede editarlo) deja una fila de `informe_cifras` por indicador y sede: clave `meta_<hash>`, fuente `pdi`, `meta` = meta del año del ciclo, `consulta` = programa, sede, origen y si el indicador debe bajar. El valor vivo, el «visto» y la **foto al enviar** son los de siempre (`informe_vivas_de` → `informe_valor_pdi`, que ahora también lee indicadores propios del programa no retirados). Enviado o aprobado no se sincroniza: manda la foto.
- **Meta del año:** 2026 o antes → `target_2026_num`; 2028 o después → `target_2028_num`; 2027 → sin meta numérica (se muestra el texto de la ficha). La meta propia de la adopción manda sobre la de la ficha.
- **Resultado:** `resultadoMeta` (Superada / Cumplida / Parcial) y `semaforo`; si el indicador debe bajar (deserción), estar por debajo supera la meta. Lógica pura en `metas-programa.ts`.
- **Seguridad:** la función exige `informe_instancia_visible`; solo trae los indicadores del programa del informe (o de los programas de la facultad del informe). No abre `imp_*` a nadie más.
- **Qué escribe la unidad:** un análisis por meta (`contenido.observaciones[clave]`) y, aparte, «Meta adicional» (`contenido.metas`, como antes). Si el programa no ha seleccionado indicadores, el editor lo dice y enlaza a `/admin/impacto/elegir`. Las demás unidades (vicerrectorías, rectorías) no cambian.
- Las filas `meta_…` no cuentan como datos propios ni entran a la matriz o al texto (`[[clave]]`).
- Los programas no tienen plantilla propia ni aparecen en el Tablero (`escribeInforme`): hoy no hay botón para abrirles informe (la base lo permite con `informe_abrir`; la plantilla sugerida sería B). Decisión de negocio pendiente.

## Esquema final (migración `0153_informes_institucionales.sql`)

Lo que quedó en la base. La interfaz y `pilo-informes` se apoyan en esto; las pruebas están en `tests/informes/sql-*.test.ts`.

### Ajustes al contrato
1. **Rectorías como unidades:** se usan con `units.kind = 'otra'` (el enum no cambia, nada más se rompe). Qué es cada unidad en el informe lo dice la **plantilla** de la instancia (C = rectoría de campus, D = Rectoría General), no `kind`.
2. **A quién sube cada informe:** columna nueva `informe_instancias.destino` (unidad que lo consolida). No se usa `parent_id` para esto: colgar facultades de una rectoría les daría a los rectores, por herencia de 0057, edición sobre ellas. `informe_abrir` la llena con `p_destino`, o con `units.reports_to`, o con `units.parent_id`; Planeación la corrige con un `update` directo.
3. **`informe_cifras` lleva tres columnas más:** `seccion_clave` (para contar los datos propios por sección), `fuente_clave` (qué fila de `informe_fuentes` usa; vacía = la misma `clave`) y `consulta` jsonb (ajuste por unidad que se mezcla sobre la consulta del catálogo, p. ej. `{"sede":"cucuta"}`). `propia` es calculada (`excel`, `manual` o `url`).
4. **Función nueva `informe_cifras_vivas(p_instancia)`:** la misma lectura que usa la foto al enviar. La interfaz la llama para mostrar las cifras en vivo y el aviso «cambió de X a Y» (comparando con `visto`). Así el valor en pantalla y la foto salen del mismo cálculo.
5. **La foto la toma un disparador**, no solo `informe_enviar`: cualquier paso a `sent` (también un `update` directo) fotografía las cifras; cualquier paso a `back` las borra (vuelven a vivas). Las validaciones de envío también van en el disparador.
6. **Devolver pide nota** (`p_nota` obligatoria en `back`). Guardar una sección o una cifra en un informe `back` lo pasa solo a `draft`.
7. **`informe_ejemplos.hash`** es calculado (`md5(texto)`): `pilo-informes` inserta con `on conflict (hash) do nothing`.
8. Pantalla de roles `informes`: los roles de fábrica la alcanzan por `all_screens`; la migración la añade a los roles hechos a mano que ya tenían `rankings` o `reportes`. El tipo `AdminScreen` y la ruta van en la interfaz.

### Tablas y columnas definitivas
| Tabla | Columnas |
| --- | --- |
| `informe_ciclos` | `id` uuid · `anio` int único · `nombre` text · `fecha_limite` date · `corte` date · `estado` (`preparacion`\|`abierto`\|`cerrado`) · `config` jsonb `{limite_propios:3, exigir_fuente:true, exigir_pilar:false}` · `created_at` · `updated_at` |
| `informe_requisitos` | `id` · `ciclo_id` · `plantilla` (A–D) · `clave` · `condicion` (`justificar`\|`sugerido`\|`no`); único (`ciclo_id`,`plantilla`,`clave`) |
| `informe_instancias` | `id` · `ciclo_id` · `unit_id` · `plantilla` (A–D) · `destino` uuid (unidad) · `estado` (`draft`\|`sent`\|`ok`\|`back`) · `nota_revision` text · `enviado_en` · `enviado_por` · `aprobado_en` · `aprobado_por` · `updated_by` · `created_at` · `updated_at`; `campus_id` (0272); único (`ciclo_id`,`unit_id`,`campus_id`) |
| `informe_secciones` | `id` · `instancia_id` · `clave` (`s1`…) · `orden` int (sale de la clave) · `contenido` jsonb (objeto) · `listo` bool · `updated_by` · `updated_at`; único (`instancia_id`,`clave`) |
| `informe_cifras` | `id` · `instancia_id` · `clave` · `etiqueta` · `seccion_clave` · `fuente_tipo` (`auto`\|`pdi`\|`aportes`\|`excel`\|`manual`\|`url`) · `fuente_nombre` · `fuente_clave` · `consulta` jsonb · `valor` numeric (nulo en `auto`/`pdi`) · `unidad` text · `meta` · `anterior` · `incluida` bool (true) · `justificacion` text · `propia` bool calculada · `pilar` text · `visto` numeric · `foto_valor` numeric · `foto_en` timestamptz · `foto_fuente` text · `updated_by` · `updated_at`; único (`instancia_id`,`clave`) |
| `informe_fuentes` | `clave` text pk · `nombre` · `tipo` (`auto`\|`pdi`) · `consulta` jsonb · `activa` bool · `created_at` · `updated_at` |
| `informe_anexos` | `id` · `instancia_id` · `n` int · `nombre` · `tipo` (`archivo`\|`url`) · `ruta` (ruta del bucket o URL https) · `descripcion` · `created_by` · `created_at`; único (`instancia_id`,`n`) |
| `informe_revisiones` | `id` · `instancia_id` · `seccion_clave` (opcional) · `decision` (`aprobado`\|`devuelto`) · `nota` · `por` · `en` |
| `informe_ejemplos` | `id` · `origen` (`informe2025`\|`aprobado`) · `anio` · `plantilla` (A–D o nulo) · `seccion_tipo` · `unidad_nombre` · `titulo` · `texto` · `hash` (= md5(texto), único) · `aprobado` bool · `created_at` |
| `informe_aprendizaje` | `id` · `instancia_id` · `seccion_clave` · `borrador_pilo` · `final_unidad` · `creado_en` |

Bucket privado **`informe-anexos`** (15 MB): ruta `<unit_id>/<instancia_id>/<archivo>`. Lee quien ve la unidad (o Planeación); sube, reemplaza o borra quien puede editar la instancia mientras esté abierta.

### Funciones (firmas exactas, todas para `authenticated`)
```sql
informe_abrir(p_ciclo uuid, p_unit uuid, p_plantilla text, p_destino uuid default null) returns uuid
  -- crea la instancia (o devuelve la que ya hay). Planeación siempre; jefe/editor de la unidad con el ciclo abierto.
informe_guardar_seccion(p_instancia uuid, p_clave text, p_contenido jsonb, p_listo boolean default false) returns informe_secciones
informe_guardar_cifra(p_instancia uuid, p_clave text, p_datos jsonb) returns informe_cifras
  -- p_datos: solo las claves que cambian, de: etiqueta, seccion_clave, fuente_tipo, fuente_nombre, fuente_clave,
  -- consulta, valor, unidad, meta, anterior, incluida, justificacion, pilar, visto. Revisa el límite de datos propios por sección.
informe_cifras_vivas(p_instancia uuid) returns table (clave text, fuente_tipo text, valor numeric, fuente text, corte text)
informe_enviar(p_instancia uuid) returns informe_instancias            -- jefe o Planeación; draft|back → sent; toma la foto
informe_cambiar_estado(p_instancia uuid, p_a text, p_nota text default null) returns informe_instancias
  -- sent→ok|back y ok→back (solo Planeación; back pide nota; deja fila en informe_revisiones); back→draft (jefe, editor o Planeación)
informe_consolidado(p_instancia uuid) returns table (instancia_id uuid, unit_id uuid, unit_nombre text, plantilla text,
  seccion_clave text, orden int, contenido jsonb, aprobado_en timestamptz)
  -- secciones de las instancias aprobadas (ok) del mismo ciclo cuyo destino es la unidad de p_instancia
-- auxiliar (la usan las dos de guardar): informe_reabrir_si_devuelto(p_instancia uuid) returns void
```
Reglas en la base (disparador `informe_instancias_guard`): transiciones `draft→sent` (jefe, Planeación), `sent→ok|back`, `ok→back` (Planeación), `back→draft` (jefe, editor, Planeación). Al enviar se exige: ciclo abierto, al menos una sección y todas `listo`, cada cifra incluida con fuente propia con `fuente_nombre` (si `exigir_fuente`) y `pilar` (si `exigir_pilar`), y justificación en las claves que `informe_requisitos` marca `justificar` para su plantilla. Con la instancia en `sent` u `ok` nadie más que Planeación cambia secciones, cifras ni anexos. Visor (Consulta) solo lee. `informe_ejemplos` e `informe_aprendizaje`: solo Planeación/admin y `service_role`.

### Cifras vivas: mapa clave → consulta
La cifra busca su fila en `informe_fuentes` por `coalesce(fuente_clave, clave)` y mezcla encima `informe_cifras.consulta`. El año es `consulta.anio` o, si falta, `informe_ciclos.anio`.

| `fuente_tipo` | `consulta` | Qué lee (lo mismo que el portal) |
| --- | --- | --- |
| `auto` (UDES en Cifras) | `{"indicador":"<od_indicators.key>", "informe":"<od_reports.slug>"?, "sede":"<campuses.slug>"?, "periodo":"<od_periods.label>"?, "anio":n?}` | `od_indicators` + `od_values` de un informe y periodo **publicados** que cubren el año (gana el periodo vigente). Cifra del año con la regla del portal (`annualFigure` de `datos-abiertos/data/terms.ts`): `suma` A+B, `promedio` (A+B)/2, `ultimo` B o A, `reportado` (o `reporting='anual'`) el valor anual. Sin sede = toda la UDES; si el total no se capturó y `aggregation='suma'`, sale de sumar todas las sedes del periodo (`od_period_campuses`), como en `repository.ts`. Corte: `od_periods.cutoff_date`. |
| `pdi` (indicador del PDI / Impacto) | `{"indicador":"<imp_indicators.code>", "programa":"<units.id>"?, "sede":"<campuses.slug>"?, "anio":n?}` | `imp_values.value_num` del indicador **publicado** en ese año; sin programa, la cifra global de la unidad dueña. `not_applicable` = sin cifra. |
| `aportes` | — | Suma de `foto_valor` de la misma `clave` en las instancias aprobadas (`ok`) del ciclo cuyo `destino` es esta unidad. |
| `excel`, `manual`, `url` | — | Su `valor`, con `fuente_nombre` como fuente. |

Ejemplos de catálogo: `('matric','Matrícula total','auto','{"indicador":"matriculados","informe":"poblacion-estudiantil"}')`, `('rc','Registros calificados','pdi','{"indicador":"EN3"}')`. La foto guarda en `foto_fuente` el texto «UDES en Cifras · <indicador> · <periodo>» (o «PDI · <código>», «Aportes aprobados», o el `fuente_nombre`).

## Interfaz (fase 1)
`InformesAdmin.tsx` monta la ruta y el riel; todo el acceso a Supabase y a `pilo-informes` está en `datos.ts`. Lógica pura con pruebas: `plantillas.ts`, `tokens.ts`, `cifras-vivas.ts`, `estados.ts`, `validacion.ts`, `capacitacion.ts`. Pantallas en `ui/`: `Tablero`, `MiInforme` (+ `Cifras`, `Bloques`, `Texto`, `modelo`), `Revision`, `Capacitacion`. Movimiento: hooks de `rankings/movimiento.ts`; base visual: `rankings/layout.css` + `informes.css`.
- El editor crea con `informe_guardar_cifra` las cifras de la plantilla que aún no tienen fila (sin fila, `informe_cifras_vivas` no las lee) y fija su primer `visto`.
- `listo` de cada sección lo calcula `validacion.ts` y el editor lo sincroniza aunque nadie escriba (p. ej. «Anexos» o una sección sin cifras que justificar).
- La nota de devolución va en `nota_revision` con una línea por sección («§s3 · Título: nota», `estados.ts`) y, además, una fila por sección en `informe_revisiones`.
- Datos propios: clave `propio_<seccion>_<base36>`, `fuente_tipo` `manual`.
- Pendiente (próxima fase): acción `mejorar` de Pilo.

## Roles que escriben informes (0169)

Antes solo escribía el informe de una unidad quien pertenecía a ella (`unit_members`). Al crear un rol, el módulo «Informes de gestión» de la matriz ofrece ahora **Quién hace el informe**: «Solo el de su unidad» (como antes), «Diligencia» (Contribuyente) o «Diligencia y envía» (Gestor), sobre «Toda la estructura» o las unidades que se marquen, agrupadas por modelo (plantilla A–D).

- Columnas: `access_roles.informe_level` (`none|editor|jefe`), `all_informe_units` y la tabla `access_role_informe_units`. Alcance exacto: una facultad no arrastra a sus programas.
- `informe_actor(unidad)` une Planeación, la pertenencia (con la herencia del árbol) y lo que da el rol, y se queda con el papel más fuerte. Las funciones de 0153 (`informe_instancia_visible/abierta`, `informe_abrir`, el disparador y las políticas de `informe_instancias`) preguntan ahora a `informe_can_view/edit` y `informe_actor`. `unit_role_at` y `unit_can_*` no cambian: los siguen usando Mis Tableros y Rankings.
- La interfaz usa `useMembresiasInforme` (pertenencias + `informe_mis_unidades()`); las funciones `pilo-informes` e `informe-plan` preguntan a `informe_actor` y, sin 0169, a `unit_role_at`.
- El menú respeta el rol: quien lleva un rol que no marca «Informes» (ni Mis Tableros, Monitor o Impacto) no los ve aunque pertenezca a una unidad. Sin rol asignado, todo sigue como antes.

## Vista Carta y PDF (0189)
El informe como saldrá en papel: portada, contenido, una o más hojas por sección, cierre y contraportada. Ruta `/admin/informes-gestion/vista?unidad=<id>`; acceso desde Mi informe, Revisión y el Tablero. Código en `vista/`.

**Papel.** Carta (215,9 × 279,4 mm) por defecto; el informe puede pasar a A4 (210 × 297 mm). El conmutador está en la vista y se guarda por informe. Márgenes de 16 mm, cabecera de 35,5 mm y pie de 18 mm, como el boletín.

**PDF.** Motor del navegador, igual que el boletín y UDrive: «Descargar PDF» abre una previsualización (`VistaPrevia.tsx`) y de ahí el diálogo de impresión (`imprimir.ts`, `@page` con el tamaño elegido y el nombre del archivo como título). No hay PDF en el servidor.

**Paginado.** De dos pasadas, con el repartidor de UDrive (`udrive/lib/paginado.ts`): las unidades del cuerpo (`armado.tsx`) se miden fuera de pantalla al ancho del cuerpo, con las fuentes y las imágenes ya cargadas (`Libro.tsx`), y se reparten con sus reglas (figura con su pie no se parte, título no queda solo, mínimo dos líneas arriba y abajo, tabla por filas con el encabezado repetido). El índice se imprime con las páginas reales. Cada sección abre hoja.

**Contenido.** Sale del mismo modelo del editor (`ui/modelo.ts` → `vista/entrada.ts`): cifras en vivo si el informe es borrador (marca «Cifras en vivo»), foto si está enviado o aprobado (marca «Foto del <fecha>»). Incluye texto con sus cifras, pilares, metas, indicadores por dimensión con gráfica de avance, matriz, filas, logros, anexos y las tablas y gráficas de UDrive de cada sección.

**Estados de una cifra** (`vista/estados.ts`): Superada (supera la meta), Cumplida (igual), Parcial (entre 70 % y la meta), Rezagada (menos de 70 %). Siempre con forma y palabra. Si el indicador debe bajar, la lógica se invierte. El semáforo del editor (`cifras-vivas.ts`) no cambia.

**Personalización** (`vista/perfil.ts`, validada y sin lanzar nunca):
- `PerfilOficina`, por unidad (`informe_perfiles`): monograma de 3 a 4 caracteres (por defecto, de las iniciales del nombre), color de acento, escudo opcional, contacto opcional (correo, teléfono, dirección, sitio web) y pie. Lo vacío no se imprime. Lo cambia el Gestor de la unidad o Planeación.
- `DisenoInforme`, por informe (`informe_diseno`): papel, portada (cinco composiciones iguales para todas las oficinas, textos con límite, foto propia con encuadre arrastrable, zoom y alineación arriba/centro/abajo), cierre (mensaje, hasta tres firmas, créditos) y contraportada. Lo cambia quien puede editar el informe mientras está en borrador o devuelto; Planeación siempre.
- El acento puede ser uno de tres sugeridos o libre. Se valida el contraste (texto blanco o marino ≥ 4,5:1; si el blanco no llega, se usa marino; si ninguno, se avisa) y se usa solo en marcos. Gráficas y estados llevan la paleta fija de datos.

**Base de datos** (`0189_informe_diseno.sql`): tablas `informe_perfiles` e `informe_diseno` con RLS sobre `informe_actor`, `informe_can_view`, `informe_instancia_visible` e `informe_instancia_abierta` (0169); bucket privado `informe-portadas` (5 MB, JPG/PNG/WebP, ruta `<unit_id>/<archivo>`); sin DELETE. Acceso en `datos.ts`: `usePerfilUnidad`, `useGuardarPerfil`, `useDisenoInforme`, `useGuardarDiseno`, `useSubirImagenPortada` (comprime con `udrive/ui/navegador.ts`) y `useUrlImagen`.

**Sin la migración** la vista funciona con los valores por defecto y se puede imprimir; un aviso dice que guardar la personalización requiere aplicar 0189 (patrón `FaltaMigracion`).

**Pendiente.** Las acciones del Plan de Trabajo de la facultad no se imprimen todavía en la sección de metas; el contacto oficial no existe, por eso es opcional; Word queda para después.


## Gestión de informes por rol (0192)

**La regla.** Gestionar es tener el tablero del ciclo, abrir y ver el informe de cualquier unidad, revisar (aprobar o devolver), el consolidador, la capacitación de Pilo, y escribir ciclos, requisitos, fuentes, corpus y aprendizaje. Ya no sale de la capacidad global (`profiles.role`), sino de `informe_gestiona()` en la base y de `puedeGestionarInformes()` en `auth.tsx`, que son la misma regla:

- la administración general siempre gestiona;
- Planeación **sin rol de acceso** gestiona, como siempre;
- Planeación **con rol de acceso** gestiona solo si el rol marca la pantalla `informes` y lleva `access_roles.informe_gestion = true`. La matriz del rol lo escribe cuando el nivel elegido en Informes de gestión es **Editar**. «Ver» no gestiona, aunque otro módulo suba la capacidad del rol.

Quien no gestiona solo tiene **Mi informe** y la **Vista del informe**, del informe de su unidad (`unit_members`) y de las unidades que su rol le da (`informe_level` + `access_role_informe_units`, 0169). Si su rol no marca la pantalla `informes`, la base tampoco le abre nada por pertenecer a una unidad (`informe_actor` y `informe_mis_unidades` exigen la pantalla). Un `?unidad=` ajeno se rechaza sin cargar datos; `/revision`, `/capacitacion`, `/consolidador` y el tablero redirigen a Mi informe y, aunque se montaran, no consultan nada.

**Qué cambia en la base.** `informe_actor`, `informe_can_view`, `informe_instancia_visible/abierta`, `informe_abrir`, `informe_reabrir_si_devuelto`, `informe_consolidado`, las políticas de ciclos, requisitos, fuentes, instancias, revisiones, ejemplos, aprendizaje y perfiles, y los buckets `informe-anexos` e `informe-portadas` usan `informe_gestiona()` donde decían `has_role_at_least('planeacion')`. Las funciones `pilo-informes` e `informe-plan` preguntan a la base con la sesión de la persona (`informe_gestiona`, `has_screen`, `informe_actor`). En `pilo-informes`, `aprender`, `ingerir`, `corpus` y `estado` son solo de gestión; `redactar` sigue siendo de quien diligencia el informe; `mejorar`, de quien diligencia alguno.

**Consolidador** (`consolidador/`, migración 0311). Solo la Rectoría, sobre su informe (plantilla D). Lo alimentan las vicerrectorías, Internacionalización y Planeación; un borrador entra con más del 80 % escrito. Cinco pasos: elegir oficinas, índice en fichas (`fichas.ts`, sin IA), validar (cruces por código y `pilo-consolidador/validar.ts` en la Mac), plan (`pilo-consolidador/planear.ts`: Pilo propone cada sección y la persona aprueba una orden editable, `consolidador/plan.ts`) y redactar con las fichas que cita esa orden. La pestaña la ven la Rectoría y la administración. No usa UDES en Cifras ni cifras vivas. Las tareas largas corren en la Mac de Pilo (`trabajador-pilo/`, migración 0310). Despliegue: `bash supabase/instalar-compilador-en-mac.sh`.

**Relleno de los roles existentes.** `informe_gestion` nace en falso. Solo se activó, una vez, en los roles de fábrica (`all_screens` y capacidad Planeación o Administración). Los roles **personalizados** que daban gestión por su capacidad la pierden hasta que el administrador abra el rol en Usuarios y roles, marque **Editar** en Informes de gestión y lo guarde. Al marcar Editar el rol se guarda sin papel por unidad (`informe_level` en `none`), porque gestionar ya incluye todas. Quien no tiene rol de acceso no cambia.

**Después de aplicar.** Aplicar la migración 0192, redesplegar `pilo-informes` e `informe-plan` (`supabase functions deploy pilo-informes --no-verify-jwt`, igual con `informe-plan`) y volver a guardar los roles personalizados que deban gestionar.

## Guía con Pilo (`guia/`)

Recorrido de 24 pasos (los de «Para quien gestiona» solo los ve quien gestiona) sobre la pantalla real, exclusivo de Mi informe en su entrada: pestaña **Guía con Pilo** en la barra del módulo, banner «¿Primera vez aquí?» arriba de Mi informe y un **?** en cada zona (también en Tablero, Revisión, Consolidador, Capacitación y Vista del informe). Maqueta aprobada: https://claude.ai/artifact/UoRAWQRdBpb3QY2pFrYvNY.

- **Dónde vive.** `pasos.ts` (textos), `contexto.tsx` (estado y localStorage), `GuiaPilo.tsx` (tarjeta flotante y foco), `AyudaPilo.tsx` (el «?» y su globo), `BannerGuia.tsx`, `voz.ts`. `InformesAdmin` monta `GuiaProvider` y `GuiaPilo`.
- **Cómo se editan los pasos.** Solo en `pasos.ts`: `CAPITULOS`, `PASOS` y `AYUDAS` (el texto de cada «?»). Es la única fuente; llevarla a una tabla editable por Planeación es cambiar de dónde se leen esas tres estructuras (no está construido). Un paso lleva su zona (`z`), su pantalla (`v`), opcionalmente el tipo de sección que abre (`tipo`; si la plantilla no lo tiene, el paso se omite), `demo` y `gestion`.
- **Cómo se asocia una zona.** Se pone `data-guia="<zona>"` en el elemento real y, si lleva «?», `<AyudaPilo zona="<zona>" />` dentro (en el título, o con `borde` sobre el borde superior). La zona debe existir en `AYUDAS` para el «?» y en `PASOS` para el recorrido. Si el elemento no está en pantalla (p. ej. el botón de Pilo con el informe en solo lectura), el foco se oculta y el paso se lee igual.
- **Lo que hace con la pantalla.** Cambia de ruta y de sección (solo la dirección: `?s=`). Los pasos «devuelto» y «aprobado» solo pintan la etiqueta, la nota y el botón de envío con un aviso de demostración; no se escribe nada en la base. No hay migraciones ni funciones nuevas.
- **Voz.** La oficial de Pilo (`sayOfficial`, la de /pregunta y la app: configurada por el admin, reproductor único con detección del tipo de audio). No usa la voz del navegador: si no hay audio, muestra «La voz de Pilo no está disponible en este momento». El reproductor no da avance por palabra: se resalta el párrafo mientras suena y la boca de Pilo se mueve con el audio.
- **Recuerda en el navegador** (localStorage, `informes:guia:*`): banner cerrado e interruptor «Leer cada paso». Nada va a la base.
- **Límites.** Textos estáticos; el consolidador es una pantalla de próxima fase y su paso lo dice; solo tema claro; el foco usa el elemento `data-guia` tal como está en pantalla (la tarjeta se recoloca sola, y se puede arrastrar).

## Un informe por unidad y por sede (0272)

La unidad y la sede del informe salen de «Dónde trabaja» (`unit_members`: unidad y `campus_id`, vacío = todas las sedes). Nadie elige la unidad en Mi informe ni en la Vista: se abre la de la persona (si trabaja en varias, la de mayor función y, a igual función, la primera del organigrama) y se enlazan las otras. Quien gestiona llega desde el Tablero del ciclo con `?unidad=<id>&sede=<slug>`; los enlaces viejos con solo `?unidad=` siguen sirviendo.
- **Sedes de una unidad** (`sedes.ts`): las de `program_campuses` del programa o, en una facultad u otra unidad, las de los programas que cuelgan de ella. Sin oferta, el informe queda sin sede. Con una sola sede, esa es; con varias y sin sede asignada, la persona elige la SEDE (no la unidad).
- **Un informe sin sede** de una unidad que sí tiene sedes se muestra como el de su primera sede (`buscarInstancia`). La migración deja con sede los de unidades ofrecidas en una sola.
- **Plan y metas** (`informe-plan`, `informe_metas_deseadas`, perfil y diseño de la unidad) siguen siendo de la UNIDAD: el plan aplica a todas sus sedes y cada informe lo toma igual. No se reparte por sede.
- **Base**: `informe_abrir(..., p_campus)`, `informe_sede_ok(unidad, sede)` y el guardián, que rechaza una sede fuera de la pertenencia y no deja cambiarla. Sin la migración, las pantallas funcionan como antes (sin sede) y abrir un informe con sede avisa que falta aplicarla.

## Estructura configurable por ciclo (0276)

Planeación arma, en el Tablero del ciclo («La estructura de cada informe»), qué secciones lleva cada plantilla en ese ciclo. Tabla `informe_secciones_config` (ciclo + plantilla + clave): `activa`, `orden`, `titulo`, `editable_por_unidad`, `libre`, `minimo`. **Sin fila manda la plantilla del código** (`plantillas.ts`): `orden` y `titulo` nulos son los de la plantilla; la migración siembra una fila por sección con los valores del código.
- **Un solo resolvedor** (`secciones-config.ts`, función pura): `estructuraDe` (todas, para el Tablero) y `resolverSecciones` (solo las activas, con título y permiso; si no queda ninguna, las del código). Lo usa `useModeloInforme` (`m.plantilla.secciones`), y con él Mi informe, la revisión, la Vista, la impresión y los controles. La edge function `pilo-informes` lo repite en `plantillas.ts` (`seccionesDe/seccionDe(plantilla, clave, config)`); mantener coherentes las dos copias.
- **Sección inactiva**: no aparece, no cuenta en «n de N listas», no bloquea el envío (`informe_validar_envio` reescrita) y sus cifras no entran a la matriz ni se exigen «Justificar». Siempre queda al menos una activa.
- **Solo lectura** (`editable_por_unidad = false`): la unidad ve la sección pero no cambia su **contenido** (`informe_secciones.contenido`: texto, pilares, metas, filas, logros, drive, bloques). Para el tipo `pdi` significa que se muestran los pilares y el texto que ya estén guardados, sin permitir marcar o desmarcar pilares ni escribir. La sección cuenta como lista (no hay nada que completar). Quien gestiona los informes (`informe_gestiona()`) sí puede escribirla desde el informe de la unidad: así Planeación deja los datos «estáticos». La base lo exige con el disparador `informe_secciones_solo_lectura`; lo que no cubre la base: las cifras (`informe_cifras`) ligadas a la sección (indicadores conectados, datos propios), que solo bloquea la pantalla.
- **Reglas del ciclo** (disparador `informe_secciones_config_guard`): en preparación se puede todo; abierto o cerrado solo se activa/desactiva y se cambia la edición (no se agregan, borran, renombran ni reordenan secciones).
- **Secciones libres** (tipo `libre`, clave `x1`, `x2`… por plantilla): solo se crean y eliminan con el ciclo en preparación. Su contenido son `bloques` ordenados dentro de `ContenidoSeccion`: `{tipo:'texto'}` (mismo campo de texto con cifras vivas) y `{tipo:'drive'}` (lista de `ElementoDrive`, igual que «Tablas y gráficas de UDrive»). Para sumar otra clase de bloque (fase 3: tabla pegada de Excel) se agrega a `BloqueLibre` y un caso en `ui/BloquesLibres.tsx`, `vista/armado.tsx` y `ui/Revision.tsx`. Está lista cuando tiene contenido y llega al mínimo de palabras (opcional, del texto de todos los bloques). Al eliminar una con contenido se pide confirmación y la base borra lo escrito en ella. Pilo y la síntesis las leen como texto simple (`textoDeContenido` une los bloques de texto); Pilo no redacta ni aprende de ellas.
- **Preparar el ciclo siguiente** copia también la estructura. Sin la migración, el Tablero lo avisa y todo sigue con las plantillas del código.
- **Bloque «tabla de Excel» (fase 3)** (`tabla-libre.ts`, `ui/BloquesLibres.tsx`): `{tipo:'tabla', titulo, nota, origen, cargada, encabezados, filas}` dentro de `bloques`. Es una **copia fija** guardada en el JSON existente (no hace falta migración nueva): no sigue al archivo; las de UDrive sí son referencia viva. Se crea pegando desde Excel (tabuladores; también CSV con «;» o «,»; celdas entre comillas con saltos) o subiendo .xlsx/.csv con `exceljs` (ya en el proyecto; elige hoja y rango opcional «B2:F30»; .xls antiguo no se lee). La primera fila es encabezado por defecto (casilla). Se editan celdas, encabezados, título y nota, se quitan filas y columnas, y se reemplaza volviendo a pegar. Límite 200 filas × 20 columnas: si se excede se recorta y se avisa. Una tabla sin celdas con datos no cuenta como contenido (ni para «lista», ni para confirmar borrado, ni se imprime). Se muestra igual que las demás tablas en armado/impresión (`unidadTabla`) y en la revisión; `pilo-informes` la lee como texto compacto (título, encabezados y 8 filas) en `textoDeContenido`. El disparador de solo lectura ya la cubre (va en `contenido`).

## Criterios base, Excel y un informe por unidad (migración 0280)

1. **Criterios base de Resultados y evidencias** (`CRITERIOS_BASE`, `indicadores-manual.ts`): Extensión (`ext`), Internacionalización (`int`), Investigación (`inv`), Enseñanza (`ens`), Gestión administrativa y financiera (`fin`) y Acciones estratégicas (`ae`), más los aprobados por Planeación y los propios de la unidad (`l_…`). Lo guardado con `acad`, `prof` o `cal` se lee como `ens` (`idCriterio`). Las secciones que consolidan (`consolida`) siguen mostrando solo los criterios de sus dimensiones. Las cifras vivas de UDES en Cifras siguen agrupadas por `DIMS`; en la síntesis y el PDF cuelgan del criterio base equivalente.
2. **Excel de resultados:** el libro trae las hojas **Cifras**, **Acciones** y **Criterios** (base, aprobados y propios de la unidad). La columna Criterio es una lista que apunta a la hoja Criterios (sin el tope de 255 caracteres) y admite escribir uno nuevo, que se crea como criterio propio una sola vez aunque aparezca en las dos hojas. La hoja única «Indicadores» de antes se sigue leyendo, también con los nombres viejos de criterio.
3. **Plantillas Excel nuevas:** «Logros» (Logro, Contexto y resultado, N.º de anexo) y «Objetivos y metas anuales» (Objetivo o meta anual, Programado, Alcanzado). Lógica en `excel-secciones.ts`; la lectura la hace `ImportarFilas`.
4. **Un informe por unidad:** las facultades son multicampus, así que el informe ya no se parte por sede. `sedes.ts` deja de repartir las unidades por sede y `unaPorUnidad` muestra un solo informe por unidad (el más avanzado) mientras queden los que 0272 partió. La migración `0280_informes_una_sola_sede.sql` deja sin sede los que son únicos en su ciclo y avisa (`raise notice`) de las unidades con varios; esos se reúnen a mano.

## Unidades por campus (migración 0297)

Las rectorías de campus (Cúcuta, Valledupar) y las vicerrectorías académicas de cada campus son **unidades aparte**, cada una con su informe (sigue valiendo un informe por unidad).
- `units.campus_id`: la sede de la unidad (vacío = toda la universidad; los programas siguen con `program_campuses`). Se elige en la ficha de la Estructura institucional para vicerrectorías, oficinas y otras dependencias.
- **Reporta a** (`reports_to`) ahora también en vicerrectorías y rectorías: la Vicerrectoría Académica de Cúcuta sube a la Rectoría de Cúcuta, y esta a la Rectoría General. Es el `destino` del informe (`informe_abrir`). Al cambiarlo, `admin_save_unit` mueve el destino de los informes abiertos (borrador o devuelto, ciclo abierto) si quien guarda gestiona los informes; los enviados y aprobados no cambian.
- En «Dónde trabaja», una unidad con sede solo ofrece esa sede, y la base lo exige (trigger `unit_members_sede_de_la_unidad`).
- El nombre en Informes lleva la sede si el nombre no la dice ya: «Vicerrectoría Académica · Cúcuta» (`nombreConSedeDeUnidad`, `datos.ts`).

## Logros libres, evidencias editables, pilares y Mi informe responsivo

1. **Logros:** sin tope. Cada logro lleva título, contexto y resultado, su anexo y, si se quiere, tablas o gráficas de UDrive (`Logro.drive`); en el PDF cada logro se dibuja con su título, su texto justificado, la evidencia y sus tablas con el mismo diseño de las demás (`armado.tsx`, `.vi-logro`). La Vista justifica todo texto corrido (`vista.css`).
2. **Evidencias y fuentes:** «Editar» en cada anexo corrige nombre, descripción, enlace o reemplaza el archivo (`useEditarAnexo`, sin migración: la política `informe_anexos_write` ya permite actualizar mientras el informe está abierto). El número del anexo se conserva, así los logros que lo citan siguen apuntando a él.
3. **Pilares en Resultados y evidencias:** cada cifra o acción puede conectarse con un pilar del PDI (`IndicadorManual.pilar`; también en las hojas Cifras y Acciones del Excel, con la hoja «Pilares»). En la Alineación estratégica cada pilar lista lo conectado y Pilo redacta el aporte con eso (`pedidoDeAporte` → acción `analizar` de `pilo-informes`; Pilo recibe tendencias y hechos, nunca valores, y cita las cifras con `[[clave]]`).
4. **Mi informe responsivo:** `responsivo.css` (el editor es un contenedor, las tablas de captura se apilan, las secciones son una tira deslizable en pantalla angosta, objetivos táctiles de 44 px). El movimiento usa `rankings/movimiento` (GSAP) y respeta `prefers-reduced-motion`.

## Libro de Excel del informe (sin migración)

Todo el informe cabe en un libro de Excel que las oficinas comparten con sus equipos o programas y recogen de vuelta. Botón «Libro de Excel» en Mi informe (`ui/LibroExcel.tsx`, cajón con dos pasos). Lógica pura y probada en `libro-informe.ts` (+ `libro-columnas.ts`, `libro-informe.test.ts`); el archivo lo arman/leen `construirLibro`, `descargarLibro` y `leerLibroCompleto` de `ui/excel.ts` (exceljs, carga perezosa).

- **Formato.** `00 Portada` (logo, unidad, plantilla, instrucciones y leyenda de colores), una hoja por sección (`NN Nombre`, máx. 31 caracteres; `NN` es la posición en la estructura completa), `Listas` y `_Control` (ocultas). Cada hoja lleva una banda azul de tres filas (título con logo, subtítulo, ayuda) y el **encabezado en la fila 4**. Azul claro = se diligencia, amarillo = obligatoria, gris = la pone el sistema (opcionalmente la hoja se protege sin contraseña). `matriz` y `anexos` van como referencia (grises) y **no se importan**. Una sección `dim` con criterios elegibles trae dos hojas: `NN Criterios` (¿Reporta aquí? Sí/No; las filas finales admiten un criterio propio → `contenido.criterios_propios`) y `NN Resultados`.
- **Resultados = mismo codec de indicadores.** La hoja de resultados tiene las columnas de la hoja «Indicadores» (`COLUMNAS_EXCEL_TODAS`) más `Pilar del PDI`, `N.º de anexos` y `Estado (lo calcula el sistema)`, y la lee `leerFilasIndicadores` (que ahora lee también la columna de anexos → `evidencias`). El estado sale de `evaluar()`; no se escribe ni se lee. Todo lo reporta la unidad (aún no hay cifras vivas del warehouse); una celda vacía queda vacía.
- **`_Control`** (clave/valor): `formato`, `version_libro`, `ciclo` (id), `anio`, `plantilla`, `instancia` (id del informe), `unidad`, `huella`, `generado`, `fila_encabezado`, `equipo` (en libros por equipo) y `sN → nombre de hoja` (`sN:crit` para la de criterios). La **huella** es un hash corto de plantilla, claves, tipos, columnas y dimensiones de las secciones activas (no de los títulos).
- **Reglas de importación.** (1) Con `_Control`: si `instancia`, `ciclo` o `plantilla` no son los de este informe, **se rechaza** con mensaje claro; si la `huella` cambió, solo se avisa. Cada hoja va a su sección por nombre (o por su número `NN` si la renombraron y es único): confianza 100 %. (2) Sin `_Control` (libro de terceros): puntaje por encabezados con alias — aciertos / min(columnas del destino con alias, columnas de la hoja) × .8; tope .3 con menos de 2 aciertos si el destino tiene varias columnas; +.2 si el nombre de la hoja trae una palabra clave; destino de texto: .45 con acierto. ≥ .75 reconocida, .4–.75 revisar, < .4 sin destino. La persona corrige la clasificación (hoja → sección o «No importar»). (3) Revisión: filas listas / con aviso / sin importar y avisos por fila (falta obligatoria, columna no encontrada, número inválido, ejemplo sin borrar, indicador sin cifra actual…); las filas con «(borre esta fila)» se omiten. (4) Modos: **agregar** (suma lo nuevo; las filas idénticas no se repiten), **llenar solo lo vacío** (una fila con la misma clave completa sus celdas vacías; el resto se suma; nada escrito se pisa) y **reemplazar** (con confirmación; conserva las tablas de UDrive de un logro que sigue, las acciones de un pilar que sigue y los indicadores pedidos por Planeación). (5) Nunca escribe si `puedeEditar(estado, rol)` es falso ni en secciones `soloLectura` (salvo Planeación). Se guarda por `useGuardarSeccion` (misma ruta del editor, recalcula «lista»).
- **Evidencias (`evid`).** Solo entran del libro los **enlaces `https://`** como anexos de tipo `url` (`useAgregarEnlaces`, sin duplicar y con numeración correlativa); los archivos no viajan en un Excel y se suben desde la sección. «Reemplazar» no borra evidencias.
- **Quién aporta.** El campo «Quién aporta este libro» se muestra en el resultado y se anota en la `descripcion` de las evidencias nuevas (campo existente). Para las demás secciones `ContenidoSeccion` no tiene dónde guardarlo sin ampliar el JSON: **propuesta** (no implementada) `contenido.aportes_libro?: { por: string; en: string; hoja: string; modo: string; filas: number }[]`, con una línea en `ui/Revision.tsx`; no requiere migración si `informe_guardar_seccion` conserva claves nuevas del jsonb, pero hay que confirmarlo y tipar `ContenidoSeccion`.
- **Un libro por equipo.** `armarLibrosPorEquipo` reparte secciones por equipo (texto libre con sugerencias) y genera un libro por equipo solo con sus hojas (numeración y huella de la estructura completa). Los libros devueltos se importan uno tras otro al mismo informe.

## Compilar informe de colaboradores con Pilo (migración 0293)

Vicerrectorías, decanaturas y rectorías reciben los libros de Excel que devuelven sus unidades de apoyo (Programas, Internacionalización, Extensión, Docencia servicio…), los organizan y Pilo Astra redacta el borrador antes de llevarlo al informe principal. Se abre desde **Mi informe → «Compilar informe de colaboradores con Pilo»** (solo Gestor y administración; el informe debe estar en borrador o devuelto) y ocupa toda la pantalla (`compilador/`).

1. **Recibir.** Libros `.xlsx` sueltos o un **ZIP** (JSZip, tope 200 archivos y 25 MB por libro): se ignora lo que no es libro (`Thumbs.db`, `~$…`, `__MACOSX`), se rechaza el de otro informe o ciclo con el texto del manual y un libro nuevo del mismo equipo reemplaza al anterior. Se **reconoce la plantilla** de cada libro (`_Control` o, sin él, la que mejor encaja por hojas y columnas) y, si no es la del informe, se **adapta**: se clasifica por encabezados ignorando el mapa de su `_Control`, y la pantalla muestra qué hoja queda en qué sección y qué columnas se movieron. Una plantilla distinta **no** es motivo de rechazo (A, B, C y D son parecidas); se puede apagar la adaptación.
2. **Organizar.** Las cifras de «Resultados» de todos los libros se agrupan por nombre (`agruparIndicadores`, raíz de palabras + Jaccard ≥ 0,6), se unifica el nombre, se muestra qué equipo lo escribió cómo (hoja y fila) y se resuelven los conflictos eligiendo el valor de un equipo o **el de la fuente primaria** (la columna «Fuente»). Una cifra escrita con letras («mil ciento veintiséis») se lee como número y se avisa.
3. **Redactar.** `pilo-compilador` escribe **una sección por llamada** (resumen, alineación, resultados, conclusiones: tipos `narr`, `pdi`, `dim`), siempre con Astra y con el razonamiento a la vista («Cómo pensó Pilo»); niveles rápida/compleja/investigación = `reasoning_effort` low/medium/high. **Sin tope fijo de tokens**: no se manda `max_tokens` y, si Astra se corta por longitud, la función le pide que continúe y une las partes (hasta 8). Pilo nunca escribe una cifra: cada número es un token `[[clave]]` de un indicador organizado y la verificación (`verificar.ts`) rechaza un token inexistente o de un dato pendiente, con un reintento. En pantalla cada cifra se toca para ver quién la aportó, en qué hoja y fila y su fuente primaria; el texto se edita en el lugar. Si cambia un dato después, la sección se marca «Datos cambiaron».
4. **Aprobar.** Se aprueba sección por sección y se elige el modo (agregar al final, llenar solo lo vacío, reemplazar). Cada libro pasa por `aplicar` (el mismo del Libro de Excel, con el nombre unificado y el valor oficial; las filas repetidas de otro equipo quedan fuera) y el texto de Pilo se guarda en `texto` con `borrador_pilo` igual: la marca «Borrador de Pilo» hasta que la persona lo edite. Los tokens de Pilo pasan a la clave que el informe da a cada indicador (`ind_<sección>_<id>`), así que siguen a su fuente.

Lo recibido y lo decidido se guarda por informe (`informe_compilacion_libros`: hojas ya leídas; `informe_compilacion`: decisiones, borradores, nivel y adaptación; guardado automático a los 800 ms) para seguir en otro momento. RLS: lee quien ve el informe (`informe_instancia_visible`); escribe quien lo diligencia (`informe_compilacion_escribe`: Planeación, Gestor o Contribuyente, solo en borrador o devuelto). La cabecera siempre muestra **Exportar Excel** (indicadores, cobertura, plantillas y borradores), **Importar al informe**, pantalla completa y cerrar: no dependen de la altura de la ventana (`100dvh`).

Código: `compilador/logica.ts` (puro, con pruebas), `datos.ts` (Supabase y cliente SSE), `Compilador.tsx`, `Pasos.tsx`, `Editor.tsx`, `compilador.css`; función `supabase/functions/pilo-compilador/` (pruebas en `tests/compilador/`). Despliegue: `bash supabase/actualizar-pilo-compilador.sh` (también reinstala `pilo-presentaciones`, que ahora tampoco lleva tope de tokens) y luego commit y push.
