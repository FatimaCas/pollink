import { filterOptions, searchProjects } from "@/src/features/discover/data/datasources/discoverFilter";

// La lectura pública (sin sesión) y el modo local filtran con estas funciones:
// deben dar lo mismo que las consultas guardadas de `roble_queries/`.
const row = (id: string, over: Record<string, unknown> = {}) => ({
  _id: id,
  title: `Proyecto ${id}`,
  description: "",
  jobs: JSON.stringify(["Biología"]),
  skills: JSON.stringify(["Compostaje"]),
  status: "open",
  createdAt: "2026-10-01T00:00:00.000Z",
  ...over,
});
const projects = [row("a"), row("b", { status: "closed", createdAt: "2026-11-01T00:00:00.000Z" })];
const members = [
  { project_id: "a", status: "active" },
  { project_id: "a", status: "left" },
];
const feed = { text: "", careers: [], skills: [], onlyOpen: false, limit: 10, offset: 0 };

test("ordena por fecha descendente, cuenta solo miembros activos y da el total", () => {
  const rows = searchProjects(projects, members, feed);
  expect(rows.map((r) => r._id)).toEqual(["b", "a"]);
  expect(rows[1]).toMatchObject({ member_count: 1, total: 2 });
});

test("filtra por abiertos, texto y carrera, y pagina", () => {
  expect(searchProjects(projects, members, { ...feed, onlyOpen: true }).map((r) => r._id)).toEqual(["a"]);
  expect(searchProjects(projects, members, { ...feed, text: "proyecto b" }).map((r) => r._id)).toEqual(["b"]);
  expect(searchProjects(projects, members, { ...feed, limit: 1, offset: 1 }).map((r) => r._id)).toEqual(["a"]);
  expect(searchProjects(projects, members, { ...feed, careers: ["fisica"] })).toEqual([]);
});

test("las opciones de filtros salen de los proyectos", () => {
  expect(filterOptions(projects, { careers: [], onlyOpen: false })).toEqual(
    expect.arrayContaining([
      { kind: "career", key: "biologia", label: "Biología", project_count: 2 },
      { kind: "skill", key: "compostaje", label: "Compostaje", project_count: 2 },
    ]),
  );
});

test("sin la lista de miembros (no se pudo leer) los proyectos salen igual, sin el número", () => {
  const rows = searchProjects(projects, null, feed);
  expect(rows.map((r) => r._id)).toEqual(["b", "a"]);
  expect(rows[1].member_count).toBeNull();
});
