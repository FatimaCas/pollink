-- Antes de roble_seed/seed.sql: qué cuentas de la semilla existen en Roble.
-- Solo lectura. Una fila por correo; `user_id` vacío = esa cuenta no existe y hay
-- que registrarla en la app (contraseña a elección) antes de sembrar. Mientras
-- falte alguna, seed.sql no inserta nada.
SELECT p.email, s.user_id, (s.user_id IS NOT NULL) AS existe
FROM (
  VALUES ('ana@demo.com'), ('beto@demo.com'), ('carla@demo.com'), ('ifeoma@demo.com'), ('teo@demo.com'),
         ('xiomara@demo.com'), ('anselmo@demo.com'), ('dayana@demo.com'), ('cristobal@demo.com'), ('matilde@demo.com')
) AS p (email)
LEFT JOIN user_system s ON lower(s.email) = lower(p.email)
ORDER BY existe, p.email;
