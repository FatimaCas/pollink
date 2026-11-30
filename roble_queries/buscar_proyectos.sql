-- Consulta guardada `buscar_proyectos`. Se crea en Roble con este SQL y la app la llama
-- por nombre con `executeQueryByName`.
--
-- buscar_proyectos ($1 = texto, $2 = carreras, $3 = habilidades, $4 = solo abiertos,
--                   $5 = tamaño de página, $6 = desplazamiento)
--   Usada por: Explorar (barra de búsqueda y hoja de filtros, paginada en el servidor).
--   $1 es el texto ya normalizado (ver normalizeLabel en src/core/utils); se busca dentro
--   del título y la descripción, normalizados igual. '' = sin condición.
--   $2, $3 y $4 son los filtros de `proyectos_filtrados`, con la misma regla: listas de
--   claves normalizadas separadas por comas ('' = todas; basta una coincidencia en cada
--   lista) y 'true' / 'false'. `total` = proyectos que cumplen, sin paginar.
--   Mismo orden y mismas columnas que `proyectos_filtrados`.
SELECT p._id, p._owner, p.title, p.description, p."imageUrl",
       p.jobs, p.skills, p.status, p.progress, p."createdAt",
       (SELECT COUNT(*) FROM project_member m
         WHERE m.project_id = p._id AND m.status = 'active') AS member_count,
       COUNT(*) OVER () AS total
FROM project p
WHERE ($1::text = '' OR strpos(
        trim(regexp_replace(regexp_replace(
          translate(lower(coalesce(p.title, '') || ' ' || coalesce(p.description, '')),
                    'áéíóúüñàèìòù', 'aeiouunaeiou'),
          '[.,/-]', ' ', 'g'), '\s+', ' ', 'g')),
        $1::text) > 0)
  AND ($4::text <> 'true' OR p.status = 'open')
  AND ($2::text = '' OR EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(p.jobs) AS j
        CROSS JOIN LATERAL (SELECT trim(regexp_replace(regexp_replace(
              translate(lower(j), 'áéíóúüñàèìòù', 'aeiouunaeiou'),
              '[.,/-]', ' ', 'g'), '\s+', ' ', 'g'))) AS n(key)
        WHERE n.key = ANY (string_to_array($2::text, ','))))
  AND ($3::text = '' OR EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(p.skills) AS s
        CROSS JOIN LATERAL (SELECT trim(regexp_replace(regexp_replace(
              translate(lower(s), 'áéíóúüñàèìòù', 'aeiouunaeiou'),
              '[.,/-]', ' ', 'g'), '\s+', ' ', 'g'))) AS n(key)
        WHERE n.key = ANY (string_to_array($3::text, ','))))
ORDER BY p."createdAt" DESC, p._id
LIMIT $5::int OFFSET $6::int;
