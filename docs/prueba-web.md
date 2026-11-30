# Probar Pollink en el navegador

Versión web de la app conectada a Roble (proyecto de desarrollo): cuentas, datos y fotos reales, no se reinician al recargar. Sirve para revisar la UX y probar flujos completos.

**Link:** https://fatimacas.github.io/pollink/ (se actualiza solo con cada cambio en `dev`; tarda 3-5 min).

## Para diseño
1. Abre el link, mejor en el celular o con el navegador en vista móvil (F12 → icono de móvil).
2. En el celular: menú del navegador → «Agregar a pantalla de inicio» para abrirla como app.
3. Crea una cuenta o entra con la tuya, o usa «Continuar como invitado». Lo que crees queda en Roble.
4. Los comentarios van como se acuerde con el equipo (issue o PR); no hay nada que instalar.

Es la versión web: la barra inferior, los márgenes del teléfono y algunos gestos pueden verse distintos a la app nativa.

## Para desarrollo
1. Rama desde `origin/dev`.
2. `npm install` y `npm run web` (con `EXPO_PUBLIC_DATA_SOURCE=local` para datos de ejemplo sin Roble; sin esa variable usa Roble, según tu `.env`).
3. `npm run build:web` genera `dist/` igual que el deploy (necesita el `.env`); `npm run build:web:local` lo genera con datos de ejemplo.
4. El deploy lee las variables del repositorio `ROBLE_BASE_URL` y `ROBLE_CONTRACT_ID` (Settings → Secrets and variables → Actions → Variables).
5. PR a `dev`. Al mergear, el workflow `Deploy web` republica el link.
5. Si falla el deploy: pestaña Actions → «Deploy web» → Re-run. Se puede lanzar a mano con «Run workflow».

Requisito único, una vez, por quien administre el repo: Settings → Pages → Source: **GitHub Actions**.
