-- Consulta guardada `proyectos_por_ids`. Se crea en Roble con este SQL y la app la llama
-- por nombre con `executeQueryByName`.
--
-- proyectos_por_ids ($1 = ids separados por coma)
--   Usada por: features/projects (getProjects: una lectura en vez de una por id).
SELECT p.* FROM project p WHERE p._id = ANY (string_to_array($1, ',')::uuid[]);
