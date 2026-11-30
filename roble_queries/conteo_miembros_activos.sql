-- Consulta guardada `conteo_miembros_activos`. Se crea en Roble con este SQL y la app la llama
-- por nombre con `executeQueryByName`.
--
-- conteo_miembros_activos ($1 = ids de proyecto separados por coma)
--   Usada por: features/projects (memberCount de varios proyectos en una lectura).
--   Compara como texto: no depende de si la columna es uuid o text.
SELECT m.project_id, COUNT(DISTINCT m.user_id) AS member_count FROM project_member m WHERE m.status = 'active' AND m.project_id::text = ANY (string_to_array($1, ',')) GROUP BY m.project_id;
