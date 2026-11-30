import { PersonCard } from "@/src/features/profile/domain/entities/UserProfile";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { PeopleDirectoryStore } from "@/src/features/profile/presentation/viewmodels/PeopleDirectoryStore";
import { fake } from "../../support/fake";

const PHOTOS: Record<string, string> = { ana: "f-ana" };
const NAMES: Record<string, string> = { ana: "Ana Torres", beto: "Beto Ramírez" };

function setup(getPeopleOf?: (ids: string[]) => Promise<Record<string, PersonCard>>) {
  const asked: string[][] = [];
  const repo = fake<ProfileRepository>(
    {
      getPeopleOf:
        getPeopleOf ??
        (async (ids) => {
          asked.push(ids);
          return Object.fromEntries(ids.filter((id) => NAMES[id]).map((id) => [id, { name: NAMES[id], photo: PHOTOS[id] ?? null }]));
        }),
    },
    "ProfileRepo",
  );
  return { store: new PeopleDirectoryStore(repo), asked };
}

test("pide los ids que faltan juntos, en una sola consulta", async () => {
  const { store, asked } = setup();
  await store.preload(["ana", "beto", "ana", ""]);
  expect(asked).toEqual([["ana", "beto"]]);
  expect(store.nameOf("ana")).toBe("Ana Torres");
  expect(store.nameOf("beto")).toBe("Beto Ramírez");
  expect(store.photoOf("ana")).toBe("f-ana");
  expect(store.photoOf("beto")).toBeNull();
});

test("lee una vez por persona aunque se pida muchas veces a la vez", async () => {
  const { store, asked } = setup();
  await Promise.all([store.preload(["ana"]), store.preload(["ana"]), store.preload(["ana"])]);
  await store.preload(["ana"]);
  expect(asked).toEqual([["ana"]]);
});

test("solo pide los que no se conocen", async () => {
  const { store, asked } = setup();
  await store.preload(["ana"]);
  await store.preload(["ana", "beto"]);
  expect(asked).toEqual([["ana"], ["beto"]]);
});

test("quien no tiene perfil se recuerda y no se vuelve a preguntar", async () => {
  const { store, asked } = setup();
  await store.preload(["nadie"]);
  await store.preload(["nadie"]);
  expect(store.nameOf("nadie")).toBeNull();
  expect(asked).toEqual([["nadie"]]);
});

test("un fallo no se recuerda: se puede reintentar", async () => {
  let fail = true;
  const { store } = setup(async (ids) => {
    if (fail) throw new Error("sin red");
    return { [ids[0]]: { name: "Ana Torres", photo: null } };
  });
  await store.preload(["ana"]);
  expect(store.nameOf("ana")).toBeNull();
  fail = false;
  await store.preload(["ana"]);
  expect(store.nameOf("ana")).toBe("Ana Torres");
});

test("clear olvida todo", async () => {
  const { store } = setup();
  await store.preload(["ana"]);
  store.clear();
  expect(store.nameOf("ana")).toBeNull();
});

test("una lectura de la sesión anterior no escribe en la nueva", async () => {
  let release: (v: Record<string, PersonCard>) => void = () => {};
  const { store } = setup(() => new Promise((resolve) => (release = resolve)));
  const slow = store.preload(["ana"]);
  store.clear();
  release({ ana: { name: "Ana Torres", photo: null } });
  await slow;
  expect(store.nameOf("ana")).toBeNull();
});

test("bindUser olvida al cambiar de persona, pero no la primera vez", async () => {
  const { store } = setup();
  store.bindUser("u1");
  await store.preload(["ana"]);
  store.bindUser("u1");
  expect(store.nameOf("ana")).toBe("Ana Torres");
  store.bindUser("u2");
  expect(store.nameOf("ana")).toBeNull();
});

test("avisa a quien escucha cuando llegan nombres, y deja de avisar al desuscribirse", async () => {
  const { store } = setup();
  const listener = jest.fn();
  const off = store.subscribe(listener);
  await store.preload(["ana"]);
  expect(listener).toHaveBeenCalledTimes(1);
  off();
  await store.preload(["beto"]);
  expect(listener).toHaveBeenCalledTimes(1);
});
