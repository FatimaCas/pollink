-- Crea la tabla `member_review` (reseñas del creador al equipo) en Roble.
-- Se ejecuta UNA vez en la consola SQL de Roble. Se puede repetir sin efecto:
-- todo va con IF NOT EXISTS.
--
-- Modelo: docs/class_diagram.puml (entity member_review) y roble.schema.desired.json.
-- Lo usa src/features/reviews.
--
-- Columnas:
--   _id          lo genera la base, como en las demás tablas de Roble.
--   _owner       quién escribió la reseña (el creador del proyecto). Lo pone
--                Roble al insertar por la API e ignora lo que mande el cliente.
--   project_id   el proyecto (cerrado) del que habla la reseña.
--   reviewee_id  la persona reseñada (user_system.user_id).
--   body         el texto: de 1 a 500 caracteres, sin quedar en blanco.
--   createdAt / updatedAt  la app los escribe (Roble no pone valores por
--                defecto); updatedAt cambia al editar.
--
-- Sin claves foráneas, como el resto de tablas del proyecto: la app valida que
-- el proyecto exista y que la persona haya estado en él. Una reseña de un
-- proyecto borrado no se muestra en ningún lado.
--
-- DESPUÉS DE EJECUTARLO, en la configuración de la tabla en Roble (no se hace
-- con SQL):
--   1. Activar la propiedad por fila (`_owner`): solo quien la escribió la edita.
--   2. Permisos: crear, leer y editar para los usuarios con cuenta. No borrar.
--   3. NO marcarla como pública: los invitados no ven reseñas.

CREATE TABLE IF NOT EXISTS member_review (
  _id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  _owner        text,
  project_id    uuid        NOT NULL,
  reviewee_id   uuid        NOT NULL,
  body          text        NOT NULL,
  "createdAt"   timestamptz NOT NULL,
  "updatedAt"   timestamptz NOT NULL,
  CONSTRAINT member_review_body_length CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  CONSTRAINT member_review_not_self CHECK (_owner IS NULL OR _owner <> reviewee_id::text),
  CONSTRAINT member_review_project_reviewee_key UNIQUE (project_id, reviewee_id)
);
