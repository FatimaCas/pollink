import AsyncStorage from "@react-native-async-storage/async-storage";
import { InitialState, NavigationState } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";

// Conserva la navegación al recargar la app o al volver de segundo plano: se
// guarda en cada cambio y se restaura al arrancar.
//
// La clave lleva versión: si cambian las rutas de `types.ts` de forma que un
// estado viejo ya no sirva, se sube la versión y el estado viejo se ignora.
const KEY = "pollink.navigation.v4";

// Solo se conserva lo que cualquiera puede ver. Las pantallas de una sesión
// (espacio de trabajo, tarea, solicitudes, perfil propio…) no se restauran:
// tras cerrar sesión o entrar con otra cuenta, reabrirían datos de la anterior
// o un proyecto ajeno. Si hay una de esas en la pila, se guarda hasta la
// anterior.
const PUBLIC_ROUTES = new Set(["Tabs", "Login", "Register", "ProjectDetail", "PersonProfile", "CollaborationHistory"]);

// El estado que vale la pena guardar, o `undefined` si no queda nada.
export function persistableState(state: NavigationState | undefined): NavigationState | undefined {
  if (!state || !Array.isArray(state.routes)) return undefined;
  const firstPrivate = state.routes.findIndex((r) => !PUBLIC_ROUTES.has(r.name));
  const routes = firstPrivate === -1 ? state.routes : state.routes.slice(0, firstPrivate);
  if (routes.length === 0) return undefined;
  return { ...state, routes, index: routes.length - 1 };
}

// Un JSON guardado solo se acepta si tiene la forma de un estado de navegación
// y todas sus rutas son públicas; si no, se empieza desde el principio.
export function parseSavedState(saved: string): InitialState | undefined {
  try {
    const parsed = JSON.parse(saved) as NavigationState | undefined;
    if (!parsed || !Array.isArray(parsed.routes)) return undefined;
    if (!parsed.routes.every((r) => r && typeof r.name === "string" && PUBLIC_ROUTES.has(r.name))) return undefined;
    return parsed as InitialState;
  } catch {
    return undefined;
  }
}

export function useNavigationPersistence(enabled: boolean) {
  const [ready, setReady] = useState(!enabled);
  const [initialState, setInitialState] = useState<InitialState | undefined>();

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (active && saved) setInitialState(parseSavedState(saved));
      })
      // Un estado ilegible no impide arrancar: se empieza desde el principio.
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  const onStateChange = useCallback(
    (state: NavigationState | undefined) => {
      if (!enabled || !state) return;
      const keep = persistableState(state);
      const write = keep ? AsyncStorage.setItem(KEY, JSON.stringify(keep)) : AsyncStorage.removeItem(KEY);
      write.catch(() => undefined);
    },
    [enabled],
  );

  return { ready, initialState, onStateChange };
}
