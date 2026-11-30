-- Consulta guardada `perfiles_por_ids`. Se crea en Roble con este SQL y la app la llama
-- por nombre con `executeQueryByName`.
--
-- perfiles_por_ids ($1 = user_ids separados por coma)
--   Usada por: features/profile (getPeopleOf: una lectura en vez de una por persona).
--   `_owner` es text: se compara como texto.
SELECT pr._owner, pr.name, pr.career, pr.skills, pr.description, pr."profilePicture" FROM profile pr WHERE pr._owner::text = ANY (string_to_array($1, ','));
