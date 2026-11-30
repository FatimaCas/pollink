-- Datos semilla de Pollink para Roble. Se ejecuta en la consola SQL de Roble.
--
-- Modelo: docs/class_diagram.puml y roble.schema.desired.json. Los datos son los de
-- la semilla local (src/core/data/localSeed.ts): 10 personas, 12 proyectos (2
-- cerrados), tareas con checklist, fechas límite (a tiempo, tarde y vencidas),
-- solicitudes (aceptadas, pendientes y una rechazada), una invitación,
-- comentarios, guardados, seguidos y reseñas del creador en los proyectos
-- cerrados. Hay además una estancia que terminó («salió»), para el historial
-- de colaboración.
--
-- ANTES DE EJECUTAR
--   1. Las 10 cuentas deben existir: regístralas en la app con los correos de
--      `people` (o cambia los correos por los de cuentas que ya existan). La
--      semilla no crea usuarios: `user_system` lo maneja Roble.
--   2. Ejecuta roble_seed/check_users.sql: debe decir que no falta ninguna.
--      Si falta alguna, esta sentencia no inserta NADA (ver `ready`).
--
-- CÓMO ESTÁ HECHA
--   - Es UNA sola sentencia (CTE con INSERT/UPDATE): o entra todo o nada.
--   - Se puede volver a ejecutar: un proyecto que ya existe (mismo título y
--     dueño) se salta con todo lo suyo; los perfiles solo se completan si siguen
--     vacíos; un seguido o una invitación repetidos no se duplican.
--   - Los contadores (`project.total_tasks`, `project.progress`,
--     `project_member.tasks_taken` / `tasks_finished`) salen de las mismas tareas
--     sembradas: `diagnostico_contadores` debe quedar sin filas.
--   - `_id` lo genera la sentencia y `_owner` es quien habría creado la fila en
--     la app (el dueño del proyecto para proyecto, tareas y estancias; quien
--     postula, comenta, guarda o sigue para lo suyo).
--   - Fechas relativas a `now()`. Las fechas límite son el final del día en
--     America/Bogota, como las guarda la app (TaskDeadline).
--   - Las listas jsonb van en la raíz (["a", "b"]), `career` es
--     {program, institution}, `role` es {name} y el estado de una solicitud es
--     {state}.
--
-- Al final devuelve una fila con cuántas filas insertó en cada tabla.

WITH
-- ─── Personas ───────────────────────────────────────────────────────────────
people (pk, email, name, program, bio, skills) AS (
  VALUES
    ('ana', 'ana@demo.com', 'Ana Torres', 'Ingeniería de Sistemas', 'Programo apps y colecciono grabaciones de pregones. Busco gente rara y buena.', '["React Native", "Python", "Cartografía sonora"]'),
    ('beto', 'beto@demo.com', 'Beto Ramirez', 'Antropología', 'Entrevisto a los que nadie entrevista: vendedores, porteros, pescadores.', '["Entrevista", "Transcripción", "Etnografía"]'),
    ('carla', 'carla@demo.com', 'Carla Mendez', 'Gastronomía', 'Fritos, sancochos y recetas que no están en ningún libro.', '["Cocina caribe", "Fotografía", "Escritura"]'),
    ('ifeoma', 'ifeoma@demo.com', 'Ifeoma Zuluaga Petrova', 'Ingeniería Acústica', 'Grabo el sonido de las ciudades a las 4 a. m. y lo convierto en mapas.', '["Grabación de campo", "Python", "Arduino"]'),
    ('teo', 'teo@demo.com', 'Teodoro «Teo» Mbappé Restrepo', 'Biología Marina', 'Cuento manatíes con drones. Pregúntame por el Canal del Dique.', '["Drones", "R", "Buceo científico"]'),
    ('xio', 'xiomara@demo.com', 'Xiomara Kwon Arrieta', 'Diseño Industrial', 'Hago muebles con redes de pesca recicladas.', '["Fabricación digital", "Figma", "Cerámica"]'),
    ('anselmo', 'anselmo@demo.com', 'Anselmo Quintero Vidal', 'Música', 'Acordeonista de día, productor de champeta de noche.', '["Acordeón", "Ableton", "Composición"]'),
    ('dayana', 'dayana@demo.com', 'Dayana Phuong Cervantes', 'Medicina', 'Futura médica con alma de botánica: mi abuela curaba con matas.', '["Botánica", "Investigación clínica", "Fotografía"]'),
    ('cristobal', 'cristobal@demo.com', 'Cristóbal Eljach Sánchez-Montes', 'Derecho', 'Derechos de quienes trabajan en la calle, en lenguaje que se entienda.', '["Derecho laboral", "Redacción", "Mediación"]'),
    ('matilde', 'matilde@demo.com', 'Matilde Abushihab Gómez', 'Arquitectura', 'Techos verdes, terrazas y todo lo que crece donde no debería.', '["AutoCAD", "Hidroponía", "Maquetas"]')
),
-- Una fila por persona aunque `user_system` repitiera el correo.
u AS MATERIALIZED (
  SELECT DISTINCT ON (p.pk) p.pk, p.email, p.name, p.program, p.bio, p.skills, s.user_id
  FROM people p
  JOIN user_system s ON lower(s.email) = lower(p.email)
  ORDER BY p.pk, s."createdAt"
),
-- Sin las 10 cuentas no se siembra nada: evita datos a medias.
ready AS (
  SELECT (SELECT count(DISTINCT pk) FROM u) = (SELECT count(*) FROM people) AS ok
),

-- ─── Proyectos ──────────────────────────────────────────────────────────────
project_seed (pk, owner, title, description, jobs, skills, status, created_days) AS (
  VALUES
    ('atlas', 'ana', 'Atlas sonoro de los pregoneros de Barranquilla', 'Grabar, transcribir y mapear los pregones de vendedores ambulantes antes de que desaparezcan: «¡Bollo e'' yuca, bollo limpio!». Cada pregón queda geolocalizado con su hora y su vendedor.', '["Ingeniería Acústica", "Antropología", "Ingeniería de Sistemas"]', '["Grabación de campo", "React Native", "Transcripción", "Cartografía sonora"]', 'open', -45),
    ('bancas', 'ana', 'Bancas que suenan cuando alguien se sienta', 'Mobiliario urbano con piezos que toca una nota distinta por persona. Prototipo para el parque Washington.', '["Diseño Industrial", "Ingeniería Electrónica", "Música"]', '["Arduino", "Fabricación digital"]', 'open', -40),
    ('manaties', 'teo', 'Censo de manatíes con drones en el Canal del Dique', 'Vuelos al amanecer, conteo con visión por computador y un tablero público para la CRA. Necesitamos manos para etiquetar 40 000 fotos.', '["Biología Marina", "Ingeniería de Sistemas", "Ingeniería Ambiental"]', '["Drones", "Visión por computador", "Python"]', 'open', -38),
    ('recetario', 'carla', 'Recetario de la abuela en realidad aumentada', 'Escaneamos las ollas de las abuelas del barrio Abajo y les pegamos sus recetas en AR.', '["Diseño Gráfico", "Gastronomía"]', '["Unity", "Fotogrametría"]', 'open', -30),
    ('sillas', 'xio', 'Sillas tejidas con redes de pesca de Puerto Colombia', 'Recogemos redes abandonadas con los pescadores y las tejemos sobre marcos de acero reciclado.', '["Diseño Industrial", "Administración"]', '["Cerámica", "Tejido", "Soldadura"]', 'open', -25),
    ('herbario', 'dayana', 'Herbario digital de plantas medicinales del mercado de Bazurto', 'Fotografiar, identificar y catalogar las matas que venden las yerbateras, con sus usos y sus advertencias.', '["Medicina", "Biología Marina", "Ingeniería de Sistemas"]', '["Botánica", "Fotografía", "Bases de datos"]', 'open', -22),
    ('ajedrez', 'cristobal', 'Liga de ajedrez para porteros de edificio', 'Torneo nocturno en las porterías de Alto Prado y El Golf. El portero que gana sube de turno.', '["Derecho", "Arquitectura"]', '["Ajedrez", "Organización de eventos"]', 'open', -20),
    ('senas', 'anselmo', 'Traductor de señas para la verbena', 'Una app que traduce en vivo las señas básicas a texto, para que las verbenas sean para todos.', '["Música", "Ingeniería de Sistemas"]', '["Visión por computador", "Lengua de señas"]', 'open', -15),
    ('fritos', 'carla', 'Mapa de los mejores fritos del Caribe', 'Carimañolas, arepas de huevo, empanadas de cazón: un mapa con quién las hace y a qué hora salen calientes.', '["Gastronomía", "Diseño Gráfico"]', '["Cartografía", "Fotografía"]', 'closed', -60),
    ('huerta', 'matilde', 'Huerta hidropónica en la terraza de Bienestar', 'Lechugas y albahaca sobre tubos de PVC para la cafetería de Bienestar Universitario.', '["Arquitectura", "Ingeniería Ambiental"]', '["Hidroponía", "Plomería básica"]', 'open', -5),
    ('cartilla', 'cristobal', 'Cartilla de derechos para vendedores ambulantes', 'Qué pueden hacer y qué no cuando llega el espacio público, escrito para leerse de pie en dos minutos.', '["Derecho", "Diseño Gráfico", "Antropología"]', '["Redacción", "Ilustración"]', 'open', -18),
    ('champeta', 'anselmo', 'Archivo de champeta en casetes', 'Digitalizar los casetes de los picós de Barranquilla antes de que se desmagneticen.', '["Música", "Ingeniería Acústica"]', '["Digitalización", "Restauración de audio"]', 'closed', -70)
),

-- ─── Tareas ─────────────────────────────────────────────────────────────────
-- deadline_days: días desde hoy (negativo = ya pasó); NULL = sin fecha límite.
-- assignee: quién la reservó (NULL = pendiente, nadie la tomó).
-- status: todo | doing | done; una tarea terminada tiene todo el checklist hecho.
-- finished_days: cuándo se terminó (solo las `done`); después de la fecha límite = tarde.
task_seed (tk, project, title, description, deadline_days, assignee, status, finished_days, checklist) AS (
  VALUES
    ('a1', 'atlas', 'Grabar pregones en el mercado de Barranquillita', 'Ir a las 5 a. m., antes del ruido de los camiones.', -2, 'ifeoma', 'done', -3, '[{"title": "Cargar baterías", "done": true}, {"title": "Grabar 20 min por puesto", "done": true}, {"title": "Subir a la nube", "done": true}]'),
    ('a2', 'atlas', 'Transcribir los 37 pregones del Prado', 'Con ortografía costeña: «e''», «pa''», «ajá».', 3, 'beto', 'doing', NULL, '[{"title": "Pregones 1–12", "done": true}, {"title": "Pregones 13–25", "done": false}, {"title": "Pregones 26–37", "done": false}]'),
    ('a3', 'atlas', 'Diseñar el ícono del vendedor de raspao', '', 6, NULL, 'todo', NULL, '[]'),
    ('a4', 'atlas', 'Pedir permiso a la Alcaldía para grabar en el Paseo Bolívar', '', NULL, 'ana', 'doing', NULL, '[]'),
    ('a5', 'atlas', 'Calibrar el micrófono binaural', 'Comparar contra la grabadora Zoom H5.', 10, NULL, 'todo', NULL, '[]'),
    ('a6', 'atlas', 'Entrevistar a don Efraín, pregonero desde 1974', '', 14, NULL, 'todo', NULL, '[]'),
    ('b1', 'bancas', 'Afinar las siete notas de la escala', '', -5, 'anselmo', 'done', -6, '[{"title": "Elegir escala pentatónica", "done": true}, {"title": "Probar con piezos", "done": true}]'),
    ('b2', 'bancas', 'Cortar el prototipo en madera', '', 4, 'xio', 'doing', NULL, '[{"title": "Planos", "done": true}, {"title": "Corte CNC", "done": false}, {"title": "Lijado", "done": false}]'),
    ('b3', 'bancas', 'Conseguir permiso del parque Washington', '', 9, NULL, 'todo', NULL, '[]'),
    ('m1', 'manaties', 'Primer vuelo de reconocimiento', '', -10, 'teo', 'done', -11, '[{"title": "Revisar clima", "done": true}, {"title": "Volar 3 tramos", "done": true}]'),
    ('m2', 'manaties', 'Etiquetar las primeras 5 000 fotos', '', -1, 'ana', 'doing', NULL, '[{"title": "Instalar la herramienta", "done": true}, {"title": "Lote 1", "done": false}, {"title": "Lote 2", "done": false}]'),
    ('m3', 'manaties', 'Entrenar el modelo de conteo', '', 12, 'ifeoma', 'doing', NULL, '[]'),
    ('m4', 'manaties', 'Revisar la salud de los ejemplares fotografiados', '', 20, NULL, 'todo', NULL, '[]'),
    ('r1', 'recetario', 'Escanear la olla de doña Mireya', '', 7, NULL, 'todo', NULL, '[]'),
    ('r2', 'recetario', 'Transcribir la receta del arroz de lisa', '', NULL, NULL, 'todo', NULL, '[]'),
    ('s1', 'sillas', 'Recolectar redes con los pescadores', '', 5, 'matilde', 'doing', NULL, '[]'),
    ('h1', 'herbario', 'Visitar a las yerbateras de la calle 30', '', -3, 'carla', 'done', -2, '[{"title": "Conseguir permiso", "done": true}, {"title": "Fotografiar 15 matas", "done": true}]'),
    ('h2', 'herbario', 'Redactar el aviso de uso responsable', '', 8, 'cristobal', 'doing', NULL, '[{"title": "Borrador", "done": false}]'),
    ('h3', 'herbario', 'Montar la base de datos de especies', '', 15, NULL, 'todo', NULL, '[]'),
    ('j1', 'ajedrez', 'Consultar el reglamento con la administración', '', -7, 'cristobal', 'doing', NULL, '[{"title": "Pedir cita", "done": true}, {"title": "Redactar", "done": false}]'),
    ('j2', 'ajedrez', 'Conseguir 12 tableros', '', NULL, NULL, 'todo', NULL, '[]'),
    ('n1', 'senas', 'Recopilar 200 clips de señas', '', 6, 'ana', 'doing', NULL, '[{"title": "Contactar a la asociación", "done": true}, {"title": "Grabar 100", "done": false}, {"title": "Grabar 200", "done": false}]'),
    ('n2', 'senas', 'Prueba de latencia en una verbena', '', 18, NULL, 'todo', NULL, '[]'),
    ('f1', 'fritos', 'Probar y puntuar 30 puestos', '', -20, 'beto', 'done', -21, '[{"title": "Lista", "done": true}, {"title": "Visitas", "done": true}]'),
    ('f2', 'fritos', 'Subir el mapa', '', -4, 'teo', 'done', -3, '[{"title": "Diseño", "done": true}, {"title": "Publicación", "done": true}]'),
    ('f3', 'fritos', 'Escribir las reseñas', '', -10, 'carla', 'done', -12, '[{"title": "Primeras 10", "done": true}, {"title": "Siguientes 20", "done": true}]'),
    ('c1', 'cartilla', 'Entrevistar a 15 vendedores', '', -6, 'beto', 'done', -7, '[{"title": "Guía de preguntas", "done": true}, {"title": "Entrevistas", "done": true}]'),
    ('c2', 'cartilla', 'Ilustrar las 8 escenas', '', 2, 'xio', 'doing', NULL, '[{"title": "Bocetos", "done": true}, {"title": "Tinta", "done": false}]'),
    ('c3', 'cartilla', 'Revisión jurídica del texto', '', 9, 'cristobal', 'doing', NULL, '[{"title": "Primera lectura", "done": true}, {"title": "Segunda lectura", "done": false}]'),
    ('c4', 'cartilla', 'Imprimir 500 copias', '', 25, NULL, 'todo', NULL, '[]'),
    ('k1', 'champeta', 'Digitalizar los 120 casetes', '', -30, 'ifeoma', 'done', -31, '[{"title": "Limpiar cabezales", "done": true}, {"title": "Digitalizar", "done": true}]'),
    ('k2', 'champeta', 'Catalogar por picó y año', '', -15, 'anselmo', 'done', -16, '[{"title": "Hoja de cálculo", "done": true}, {"title": "Etiquetas", "done": true}]')
),

-- ─── Equipos ────────────────────────────────────────────────────────────────
-- Colaboradores (el creador entra solo, desde `project_seed`). left_days: la
-- estancia terminó (`left`) ese día; NULL = sigue activa.
team_seed (project, person, left_days) AS (
  VALUES
    ('atlas', 'ifeoma', NULL::int), ('atlas', 'beto', NULL),
    ('bancas', 'xio', NULL), ('bancas', 'anselmo', NULL), ('bancas', 'dayana', -12),
    ('manaties', 'ana', NULL), ('manaties', 'ifeoma', NULL), ('manaties', 'dayana', NULL),
    ('recetario', 'beto', NULL),
    ('sillas', 'matilde', NULL),
    ('herbario', 'carla', NULL), ('herbario', 'cristobal', NULL),
    ('ajedrez', 'matilde', NULL),
    ('senas', 'ana', NULL), ('senas', 'ifeoma', NULL),
    ('fritos', 'beto', NULL), ('fritos', 'teo', NULL),
    ('cartilla', 'beto', NULL), ('cartilla', 'anselmo', NULL), ('cartilla', 'xio', NULL), ('cartilla', 'matilde', NULL), ('cartilla', 'dayana', NULL),
    ('champeta', 'ifeoma', NULL)
),
-- Solicitudes que no terminaron en estancia (las aceptadas salen de `team_seed`).
open_request_seed (project, person, state, created_days) AS (
  VALUES
    ('atlas', 'anselmo', 'pending', -2),
    ('atlas', 'teo', 'pending', -1),
    ('bancas', 'ifeoma', 'pending', -3),
    ('herbario', 'ana', 'pending', -1),
    ('huerta', 'teo', 'rejected', -4)
),
invitation_seed (project, person) AS (
  VALUES ('sillas', 'ana')
),
comment_seed (task, person, body, hours_ago) AS (
  VALUES
    ('a1', 'ana', 'Quedó limpio, ni un camión. ¡Gracias, Ifeoma!', 70),
    ('a2', 'beto', 'El del bollo limpio tiene tres variantes, ¿las cuento como una?', 26),
    ('a2', 'ana', 'Cuéntalas aparte, la entonación cambia el sentido.', 20),
    ('m2', 'ana', 'Voy por el lote 1. Los manatíes se parecen a las boyas, ojo.', 10),
    ('h1', 'carla', 'Doña Rosa me regaló un manojo de ruda. Dice que es para la suerte.', 46),
    ('f1', 'beto', 'Las de huevo de Luruaco no tienen rival, discútanme.', 500),
    ('c1', 'beto', 'Casi todos conocen el decreto pero no el recurso. Eso es lo que falta.', 150)
),
saved_seed (project, person) AS (
  VALUES ('atlas', 'xio'), ('recetario', 'ana'), ('herbario', 'ana'), ('ajedrez', 'ana'), ('ajedrez', 'teo')
),
-- Reseñas del creador (solo proyectos cerrados). edited_days: si no es NULL, se
-- editó ese día (la app la marca «editada»).
review_seed (project, person, body, created_days, edited_days) AS (
  VALUES
    ('fritos', 'beto', 'Recorrió los 30 puestos en dos fines de semana y documentó cada uno con foto y horario. Sus notas de campo fueron la base del mapa.', -3, NULL::int),
    ('fritos', 'teo', 'Publicó el mapa con un día de retraso, pero quedó impecable y fácil de usar. Siempre dispuesto a corregir lo que le pedimos.', -3, -1),
    ('champeta', 'ifeoma', 'Digitalizó los 120 casetes sin perder ninguno. Muy cuidadosa con el material y avisó a tiempo cada vez que algo se demoraba.', -10, NULL)
),
follow_seed (follower, followed) AS (
  VALUES
    ('ana', 'ifeoma'), ('ana', 'teo'), ('ana', 'xio'),
    ('ifeoma', 'ana'), ('ifeoma', 'teo'),
    ('teo', 'ana'),
    ('xio', 'ana'), ('xio', 'ifeoma'),
    ('anselmo', 'ana'), ('anselmo', 'dayana'),
    ('dayana', 'cristobal')
),

-- ─── Lo que se va a insertar, con sus ids ──────────────────────────────────
-- Solo los proyectos que aún no existen (mismo título y dueño): así la
-- sentencia se puede repetir. Todo lo demás cuelga de aquí.
proj AS MATERIALIZED (
  SELECT gen_random_uuid() AS id, ps.pk, ps.title, ps.description, ps.jobs, ps.skills, ps.status,
         now() + make_interval(days => ps.created_days) AS created_at,
         ps.created_days, o.user_id AS owner_id
  FROM project_seed ps
  JOIN u o ON o.pk = ps.owner
  WHERE (SELECT ok FROM ready)
    AND NOT EXISTS (SELECT 1 FROM project p WHERE p.title = ps.title AND p._owner = o.user_id::text)
),
tsk AS MATERIALIZED (
  SELECT gen_random_uuid() AS id, ts.tk, ts.title, ts.description, ts.status, ts.checklist,
         pr.id AS project_id, pr.owner_id, a.user_id AS assignee_id, ts.assignee,
         CASE WHEN ts.deadline_days IS NULL THEN NULL
              ELSE (date_trunc('day', now() AT TIME ZONE 'America/Bogota')
                    + make_interval(days => ts.deadline_days)
                    + interval '23 hours 59 minutes 59 seconds') AT TIME ZONE 'America/Bogota'
         END AS deadline,
         CASE WHEN ts.status = 'done' THEN now() + make_interval(days => ts.finished_days) END AS finished_at,
         ts.project
  FROM task_seed ts
  JOIN proj pr ON pr.pk = ts.project
  LEFT JOIN u a ON a.pk = ts.assignee
),
-- Contadores por proyecto y por persona, de las tareas sembradas.
proj_counts AS (
  SELECT pr.id, count(t.id) AS total, count(t.id) FILTER (WHERE t.status = 'done') AS done
  FROM proj pr LEFT JOIN tsk t ON t.project_id = pr.id
  GROUP BY pr.id
),
person_counts AS (
  SELECT project_id, assignee_id, count(*) AS taken, count(*) FILTER (WHERE status = 'done') AS finished
  FROM tsk WHERE assignee_id IS NOT NULL
  GROUP BY project_id, assignee_id
),
stays AS (
  -- El creador, desde que creó el proyecto.
  SELECT pr.id AS project_id, pr.owner_id, pr.owner_id AS user_id, 'owner' AS role,
         pr.created_at AS joined_at, NULL::timestamptz AS left_at
  FROM proj pr
  UNION ALL
  -- Los colaboradores entran unos días después de creado (y nunca en el futuro).
  SELECT pr.id, pr.owner_id, p.user_id, 'collaborator',
         now() + make_interval(days => least(pr.created_days + 3, -1)),
         CASE WHEN ts.left_days IS NULL THEN NULL ELSE now() + make_interval(days => ts.left_days) END
  FROM team_seed ts
  JOIN proj pr ON pr.pk = ts.project
  JOIN u p ON p.pk = ts.person
),

-- ─── Inserciones ────────────────────────────────────────────────────────────
-- Perfil: quien ya entró a la app tiene uno vacío (ensureMyProfile); se
-- completa solo si sigue vacío, para no pisar datos reales.
upd_profile AS (
  UPDATE profile pf
     SET name = x.name,
         career = jsonb_build_object('program', x.program, 'institution', 'Universidad del Norte'),
         skills = x.skills::jsonb,
         description = x.bio
    FROM u x
   WHERE (SELECT ok FROM ready)
     AND pf._owner = x.user_id::text
     AND coalesce(pf.description, '') = ''
     AND coalesce(pf.career ->> 'program', '') = ''
  RETURNING pf._id
),
ins_profile AS (
  INSERT INTO profile (_id, _owner, name, career, skills, "profilePicture", description)
  SELECT gen_random_uuid(), x.user_id::text, x.name,
         jsonb_build_object('program', x.program, 'institution', 'Universidad del Norte'),
         x.skills::jsonb, '', x.bio
  FROM u x
  WHERE (SELECT ok FROM ready)
    AND NOT EXISTS (SELECT 1 FROM profile pf WHERE pf._owner = x.user_id::text)
  RETURNING _id
),
ins_project AS (
  INSERT INTO project (_id, _owner, title, "imageUrl", description, jobs, skills, status, total_tasks, progress, "createdAt")
  SELECT pr.id, pr.owner_id::text, pr.title, '', pr.description, pr.jobs::jsonb, pr.skills::jsonb, pr.status,
         c.total, CASE WHEN c.total = 0 THEN 0 ELSE c.done * 100.0 / c.total END, pr.created_at
  FROM proj pr JOIN proj_counts c ON c.id = pr.id
  RETURNING _id
),
ins_member AS (
  INSERT INTO project_member (_id, _owner, user_id, project_id, role, status, "joinedAt", "leftAt", tasks_finished, tasks_taken)
  SELECT gen_random_uuid(), s.owner_id::text, s.user_id, s.project_id,
         jsonb_build_object('name', s.role),
         CASE WHEN s.left_at IS NULL THEN 'active' ELSE 'left' END,
         s.joined_at, s.left_at,
         -- Una estancia que terminó no se lleva tareas en esta semilla.
         CASE WHEN s.left_at IS NULL THEN coalesce(pc.finished, 0) ELSE 0 END,
         CASE WHEN s.left_at IS NULL THEN coalesce(pc.taken, 0) ELSE 0 END
  FROM stays s
  LEFT JOIN person_counts pc ON pc.project_id = s.project_id AND pc.assignee_id = s.user_id
  RETURNING _id
),
ins_request AS (
  INSERT INTO project_join_request (_id, _owner, user_id, project_id, status, "createdAt", "updatedAt", reviewed_by)
  -- Las de los colaboradores, aceptadas por el creador el día que entraron.
  SELECT gen_random_uuid(), s.user_id::text, s.user_id, s.project_id,
         jsonb_build_object('state', 'accepted'),
         s.joined_at - interval '1 day', s.joined_at, s.owner_id
  FROM stays s WHERE s.role = 'collaborator'
  UNION ALL
  SELECT gen_random_uuid(), p.user_id::text, p.user_id, pr.id,
         jsonb_build_object('state', r.state),
         now() + make_interval(days => r.created_days),
         now() + make_interval(days => CASE WHEN r.state = 'pending' THEN r.created_days ELSE r.created_days + 1 END),
         CASE WHEN r.state = 'pending' THEN NULL ELSE pr.owner_id END
  FROM open_request_seed r
  JOIN proj pr ON pr.pk = r.project
  JOIN u p ON p.pk = r.person
  RETURNING _id
),
ins_invitation AS (
  INSERT INTO project_invitation (_id, _owner, project_id, email, user_id, status, "createdAt")
  SELECT gen_random_uuid(), pr.owner_id::text, pr.id, p.email, p.user_id, 'pending', pr.created_at + interval '1 hour'
  FROM invitation_seed i
  JOIN proj pr ON pr.pk = i.project
  JOIN u p ON p.pk = i.person
  RETURNING _id
),
ins_task AS (
  INSERT INTO task (_id, _owner, project_id, title, description, status, deadline, finished_at, assignee_id, checklist)
  SELECT t.id, t.owner_id::text, t.project_id, t.title, t.description, t.status, t.deadline, t.finished_at, t.assignee_id, t.checklist::jsonb
  FROM tsk t
  RETURNING _id
),
ins_comment AS (
  INSERT INTO contribution (_id, _owner, user_id, project_id, task_id, description, "createdAt")
  SELECT gen_random_uuid(), p.user_id::text, p.user_id, t.project_id, t.id, c.body,
         now() - make_interval(hours => c.hours_ago)
  FROM comment_seed c
  JOIN tsk t ON t.tk = c.task
  JOIN u p ON p.pk = c.person
  RETURNING _id
),
ins_saved AS (
  INSERT INTO project_saved (_id, _owner, user_id, project_id, "createdAt")
  SELECT gen_random_uuid(), p.user_id::text, p.user_id, pr.id, now() - interval '2 days'
  FROM saved_seed s
  JOIN proj pr ON pr.pk = s.project
  JOIN u p ON p.pk = s.person
  RETURNING _id
),
ins_review AS (
  INSERT INTO member_review (_id, _owner, project_id, reviewee_id, body, "createdAt", "updatedAt")
  SELECT gen_random_uuid(), pr.owner_id::text, pr.id, p.user_id, r.body,
         now() + make_interval(days => r.created_days),
         now() + make_interval(days => coalesce(r.edited_days, r.created_days))
  FROM review_seed r
  JOIN proj pr ON pr.pk = r.project AND pr.status = 'closed'
  JOIN u p ON p.pk = r.person
  RETURNING _id
),
ins_follow AS (
  INSERT INTO user_follow (_id, _owner, follower_id, followed_id, "createdAt")
  SELECT gen_random_uuid(), a.user_id::text, a.user_id, b.user_id, now() - interval '3 days'
  FROM follow_seed f
  JOIN u a ON a.pk = f.follower
  JOIN u b ON b.pk = f.followed
  WHERE (SELECT ok FROM ready)
    AND NOT EXISTS (SELECT 1 FROM user_follow uf WHERE uf.follower_id = a.user_id AND uf.followed_id = b.user_id)
  RETURNING _id
)
SELECT (SELECT ok FROM ready)               AS cuentas_completas,
       (SELECT count(*) FROM upd_profile)    AS perfiles_completados,
       (SELECT count(*) FROM ins_profile)    AS perfiles_nuevos,
       (SELECT count(*) FROM ins_project)    AS proyectos,
       (SELECT count(*) FROM ins_member)     AS estancias,
       (SELECT count(*) FROM ins_request)    AS solicitudes,
       (SELECT count(*) FROM ins_invitation) AS invitaciones,
       (SELECT count(*) FROM ins_task)       AS tareas,
       (SELECT count(*) FROM ins_comment)    AS comentarios,
       (SELECT count(*) FROM ins_saved)      AS guardados,
       (SELECT count(*) FROM ins_review)     AS resenas,
       (SELECT count(*) FROM ins_follow)     AS seguidos;
