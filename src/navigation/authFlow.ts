import { StackActions } from "@react-navigation/native";

// Login y Register se abren desde varios sitios (el menú, el diálogo «necesitas
// una cuenta», el uno desde el otro). Por eso nadie puede suponer cuántas
// pantallas de auth hay apiladas: se mira la pila.
const AUTH_ROUTES = new Set(["Login", "Register"]);

type Route = { name: string };
type Nav = { getState(): { routes: Route[] } | undefined; dispatch(action: ReturnType<typeof StackActions.pop>): void };

// Cuántas pantallas de auth hay seguidas arriba de la pila.
export function authRoutesOnTop(routes: Route[]): number {
  let count = 0;
  for (let i = routes.length - 1; i >= 0 && AUTH_ROUTES.has(routes[i].name); i--) count++;
  return count;
}

// Cierra el flujo de auth entero, sea cual sea su profundidad, y deja a la
// persona donde estaba (p. ej. en el proyecto al que se iba a postular).
export function closeAuthFlow(nav: Nav): void {
  const count = authRoutesOnTop(nav.getState()?.routes ?? []);
  if (count > 0) nav.dispatch(StackActions.pop(count));
}

// ¿Login está justo debajo de la pantalla actual? Si sí, «ya tengo cuenta» basta
// con volver; si no, hay que reemplazar la pantalla por Login.
export function loginIsBelow(routes: Route[] | undefined): boolean {
  return routes?.[routes.length - 2]?.name === "Login";
}
