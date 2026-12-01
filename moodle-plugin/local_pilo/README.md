# Pilo en el Aula · plugin `local_pilo` para Moodle

Pone el chat de Mr. Pilo en Enseñanza dentro de las páginas de Moodle y le dice a
Pilo, con una credencial firmada en el servidor de Moodle, quién pregunta, desde
qué curso y con qué rol (estudiante, profesor o dirección).

Pilo conoce a la persona, su rol y sus cursos, y responde con los documentos
cargados en su memoria. Desde la fase 2 también lee notas y entregas (ver abajo).

Requiere Moodle 4.1 o posterior (probado en sintaxis con PHP 8.6; Moodle 4.1 pide PHP 7.4 a 8.1, 4.4 pide 8.1 a 8.3, 5.0 pide 8.2 a 8.4).

## Qué viaja a Pilo

La credencial (JWT HS256) dura 5 minutos y lleva solo:

| Dato | Para qué |
| --- | --- |
| Id de la persona en este Moodle | Saber que es la misma persona entre preguntas y limitar cuántas hace por hora |
| Nombre de pila | Llamarla por su nombre |
| Rol: `estudiante`, `profesor` o `direccion` | Las reglas de Pilo para ese rol |
| Curso de la página y hasta 25 cursos, con el rol en cada uno | Responder sobre sus cursos |

No viajan el correo, el documento, el usuario ni las notas. El navegador lleva la
credencial pero no puede cambiarla: si cambia una letra, la firma deja de servir.

### Cómo se decide el rol

- **Profesor** en un curso: puede ver todas las calificaciones (`moodle/grade:viewall`).
- **Estudiante** en un curso: está matriculado y activo.
- Fuera de un curso: **dirección** si tiene `local/pilo:direccion` en alguna categoría o en el sitio (por defecto, el rol
  Gestor); si no, profesor si enseña algún curso; si no, estudiante.

## Instalación

1. **En Pilo:** en Mr. Pilo en Enseñanza › Memoria › Moodle, el sitio de este Moodle
   (si no existe, agréguelo con su dirección) › **Crear clave del plugin**. Copie la
   clave: no se vuelve a mostrar. Anote también el id del sitio.
2. **En Pilo:** en el chat emergente de Enseñanza, agregue la dirección de este Moodle
   a los portales permitidos.
3. **Empaquete el plugin** desde la carpeta `moodle-plugin`:

   ```bash
   cd moodle-plugin && zip -r local_pilo.zip local_pilo
   ```

4. **En Moodle:** Administración del sitio › Extensiones › Instalar complementos ›
   suba `local_pilo.zip` (o copie la carpeta en `moodle/local/pilo`) y complete la
   actualización.
5. **En Moodle:** Administración del sitio › Extensiones › Locales › **Pilo en el Aula**:
   - Dirección de Pilo: `https://planeacion.udes.edu.co`
   - Id del sitio: el de Pilo (por ejemplo `aula-bga`)
   - Clave de firma: la del paso 1
   - Dónde aparece Pilo: solo dentro de los cursos (recomendado para empezar)
   - Mostrar a Pilo: encendido
6. Purgue las cachés de Moodle y abra un curso: Pilo aparece en la esquina.

## Fase 2: notas y entregas

Cuando alguien pregunta por notas o entregas, la función `pilo-aula` lee Moodle con el
token del sitio (el mismo de Mr. Pilo en Enseñanza › Memoria › Moodle). El usuario y el
curso salen siempre de la credencial firmada, nunca de lo que se escriba en el chat:

- **Estudiante:** solo sus notas del curso donde está, sin las que el profesor ocultó,
  y las entregas de las próximas 3 semanas.
- **Profesor:** el libro de calificaciones del curso donde es profesor (calificadas,
  vacías, promedios, pesos y quién va bajo 3,0).

Al servicio externo de ese token hay que agregarle estas dos funciones:

- `gradereport_user_get_grade_items`
- `mod_assign_get_assignments`

Y el rol del usuario del token necesita, en el sistema: `moodle/grade:viewall`,
`gradereport/user:view`, `moodle/course:view` y `mod/assign:view`.

Además, el servidor de Pilo debe poder llegar a Moodle por internet: si el nombre del
Moodle resuelve a una IP interna, Pilo no lo consulta.

## Fase 3: Dirección y alertas tempranas

- **Dirección:** quien tenga `local/pilo:direccion` en una categoría (una facultad o un
  programa) o en todo el sitio puede preguntar fuera de un curso por el corte de esos
  programas: cursos con notas cargadas, avance de calificación, cursos con pesos que no
  suman 100 % y cuántos estudiantes van bajo 3,0. Nunca ve nombres de personas, y donde
  hay menos de 5 la cifra se publica como «< 5». Se leen hasta 40 cursos por programa;
  el resultado se guarda 10 minutos.
- **Alerta temprana:** al abrir a Pilo en un curso donde es profesor, Pilo le dice cuántos
  estudiantes van bajo 3,0 y cuántas notas faltan por cargar. Los nombres los pide él en el chat.

Para dar el rol de Dirección a alguien: Administración del sitio › Usuarios › Permisos ›
Definir roles, cree (o edite) un rol con `local/pilo:direccion` permitido y asígnelo en la
categoría del programa o facultad (Cursos › Gestionar cursos y categorías › la categoría ›
Asignar roles).

Al servicio externo del token agregue también:

- `core_course_get_categories`
- `core_course_get_courses_by_field`

## Cambiar o quitar la clave

Si la clave se filtra, cree otra en Pilo y péguela en Moodle: la anterior deja de
servir de inmediato (en menos de un minuto, por la caché de la función). Quitarla
en Pilo apaga el chat de ese Moodle.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `classes/firma.php` | Calcula el rol y los cursos y firma la credencial |
| `classes/hook_callbacks.php`, `db/hooks.php` | Pone la línea de Pilo antes del pie de página (Moodle 4.4+) |
| `lib.php` | Lo mismo para Moodle 4.1 a 4.3 |
| `classes/external/firma.php`, `db/services.php` | `local_pilo_firma`: credencial nueva por AJAX cuando la anterior vence |
| `db/access.php` | Capacidades `local/pilo:usar` y `local/pilo:direccion` |
| `classes/privacy/provider.php` | Declara los datos que salen hacia Pilo |
