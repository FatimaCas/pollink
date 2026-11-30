import AsyncStorage from "@react-native-async-storage/async-storage";
import { renderHook, waitFor } from "@testing-library/react-native";

import { NavigationState } from "@react-navigation/native";

import { parseSavedState, persistableState, useNavigationPersistence } from "@/src/navigation/navigationPersistence";

const OLD = { routes: [{ name: "ProjectMembers", params: { projectId: "p1" } }] };

describe("useNavigationPersistence", () => {
  beforeEach(() => AsyncStorage.clear());

  test("ignora un estado guardado con la clave anterior (rutas que ya no existen)", async () => {
    await AsyncStorage.setItem("pollink.navigation.v1", JSON.stringify(OLD));
    const { result } = renderHook(() => useNavigationPersistence(true));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.initialState).toBeUndefined();
  });
});

describe("qué se guarda de la navegación", () => {
  const state = (...names: string[]): NavigationState =>
    ({ key: "k", index: names.length - 1, routeNames: names, routes: names.map((name) => ({ key: name, name })), type: "stack", stale: false }) as NavigationState;

  test("las pantallas públicas se guardan tal cual", () => {
    expect(persistableState(state("Tabs", "ProjectDetail"))?.routes.map((r) => r.name)).toEqual(["Tabs", "ProjectDetail"]);
  });

  test("se corta en la primera pantalla de sesión: no se reabre el proyecto de otra cuenta", () => {
    const kept = persistableState(state("Tabs", "ProjectDetail", "ProjectWorkspace", "TaskDetail"));
    expect(kept?.routes.map((r) => r.name)).toEqual(["Tabs", "ProjectDetail"]);
    expect(kept?.index).toBe(1);
  });

  test("si lo primero ya es privado, no queda nada", () => {
    expect(persistableState(state("ProjectWorkspace"))).toBeUndefined();
    expect(persistableState(undefined)).toBeUndefined();
  });

  test("un JSON guardado se acepta solo si es un estado de rutas públicas", () => {
    expect(parseSavedState(JSON.stringify(state("Tabs", "PersonProfile")))).toBeDefined();
    expect(parseSavedState(JSON.stringify(state("Tabs", "TaskDetail")))).toBeUndefined();
    expect(parseSavedState("{no es json")).toBeUndefined();
    expect(parseSavedState(JSON.stringify({ routes: "x" }))).toBeUndefined();
    expect(parseSavedState("null")).toBeUndefined();
  });

  test("el hook no guarda una pila con pantallas de sesión y borra lo guardado", async () => {
    await AsyncStorage.setItem("pollink.navigation.v4", "viejo");
    const { result } = renderHook(() => useNavigationPersistence(true));
    await waitFor(() => expect(result.current.ready).toBe(true));
    result.current.onStateChange(state("ProjectWorkspace"));
    await waitFor(async () => expect(await AsyncStorage.getItem("pollink.navigation.v4")).toBeNull());
    result.current.onStateChange(state("Tabs", "ProjectDetail", "TaskDetail"));
    await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem("pollink.navigation.v4")) ?? "{}").routes).toHaveLength(2));
  });
});
