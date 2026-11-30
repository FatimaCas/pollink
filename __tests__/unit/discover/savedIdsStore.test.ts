import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import { SavedIdsStore } from "@/src/features/discover/presentation/viewmodels/SavedIdsStore";
import { fake } from "../../support/fake";

const flush = () => new Promise((r) => setTimeout(r, 0));
const storeWith = (savedIds: (id: string) => Promise<string[]>) => new SavedIdsStore(fake<DiscoverRepository>({ savedIds }, "DiscoverRepo"));

describe("SavedIdsStore", () => {
  test("lee una vez por persona aunque varias pantallas lo pidan", async () => {
    const savedIds = jest.fn(async () => ["p1"]);
    const store = storeWith(savedIds);
    store.bind("u1");
    store.bind("u1");
    await flush();
    expect(savedIds).toHaveBeenCalledTimes(1);
    expect([...store.idsFor("u1")]).toEqual(["p1"]);
  });

  test("nunca enseña los guardados de otra persona", async () => {
    const store = storeWith(async (id) => (id === "u1" ? ["p1"] : ["p2"]));
    store.bind("u1");
    await flush();
    expect(store.idsFor("u2").size).toBe(0); // antes de ligar a u2
    store.bind("u2");
    expect(store.idsFor("u1").size).toBe(0);
    expect(store.idsFor("u2").size).toBe(0); // aún cargando
    await flush();
    expect([...store.idsFor("u2")]).toEqual(["p2"]);
  });

  test("al cerrar sesión se vacía", async () => {
    const store = storeWith(async () => ["p1"]);
    store.bind("u1");
    await flush();
    store.bind(null);
    expect(store.idsFor("u1").size).toBe(0);
    expect(store.idsFor(null).size).toBe(0);
  });

  test("lo guardado mientras llegaba la lectura no se pierde", async () => {
    let resolve!: (ids: string[]) => void;
    const store = storeWith(() => new Promise((r) => (resolve = r)));
    store.bind("u1");
    await flush(); // la lectura ya salió y espera respuesta
    store.set("nuevo", true);
    store.set("viejo", false);
    resolve(["viejo", "otro"]);
    await flush();
    expect([...store.idsFor("u1")].sort()).toEqual(["nuevo", "otro"]);
  });

  test("una lectura de la persona anterior que llega tarde se descarta", async () => {
    let resolveA!: (ids: string[]) => void;
    const store = storeWith((id) => (id === "a" ? new Promise((r) => (resolveA = r)) : Promise.resolve(["pb"])));
    store.bind("a");
    store.bind("b");
    await flush();
    resolveA(["pa"]);
    await flush();
    expect([...store.idsFor("b")]).toEqual(["pb"]);
  });

  test("avisa a quien escucha cuando cambia", async () => {
    const store = storeWith(async () => []);
    const listener = jest.fn();
    store.subscribe(listener);
    store.bind("u1");
    await flush();
    store.set("p", true);
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test("sin red conserva lo que se guardó y no revienta", async () => {
    const store = storeWith(() => Promise.reject(new Error("sin red")));
    store.bind("u1");
    store.set("p", true);
    await flush();
    expect([...store.idsFor("u1")]).toEqual(["p"]);
  });

  test("si la primera lectura falla, el siguiente bind de la misma persona la reintenta", async () => {
    const savedIds = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue(["p1"]);
    const store = storeWith(savedIds);
    store.bind("u1");
    await flush();
    expect(store.idsFor("u1").size).toBe(0);
    store.bind("u1"); // otra pantalla que se monta
    await flush();
    expect(savedIds).toHaveBeenCalledTimes(2);
    expect([...store.idsFor("u1")]).toEqual(["p1"]);
    store.bind("u1"); // ya leído: no se vuelve a pedir
    await flush();
    expect(savedIds).toHaveBeenCalledTimes(2);
  });

  test("lo tocado tras una lectura fallida se conserva al reintentar", async () => {
    const savedIds = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue(["p1"]);
    const store = storeWith(savedIds);
    store.bind("u1");
    await flush();
    store.set("p2", true);
    store.bind("u1");
    await flush();
    expect([...store.idsFor("u1")].sort()).toEqual(["p1", "p2"]);
  });
});
