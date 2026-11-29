import { DummyData } from "@/src/core/data/dummyData";
import { TABLES } from "@/src/core/roble/tables";
import { DiscoverInMemoryDataSource } from "@/src/features/discover/data/datasources/DiscoverInMemoryDataSource";
import { DiscoverRepositoryImpl } from "@/src/features/discover/data/repositories/DiscoverRepositoryImpl";
import { NO_FILTER } from "@/src/features/discover/domain/entities/ProjectFilter";

// La fuente en memoria sigue la misma regla que `proyectos_filtrados.sql`:
// dentro de cada lista basta con una coincidencia.
function repoWith(projects: { _id: string; jobs: string[]; skills: string[] }[]) {
  const data = new DummyData({ latencyMs: 0 });
  for (const p of projects) {
    data.table(TABLES.project).push({
      ...p,
      _owner: "u1",
      title: p._id,
      description: "",
      jobs: JSON.stringify(p.jobs),
      skills: JSON.stringify(p.skills),
      status: "open",
      progress: 0,
      createdAt: "2026-10-01T00:00:00.000Z",
    });
  }
  return new DiscoverRepositoryImpl(new DiscoverInMemoryDataSource(data));
}

test("una carrera con varias habilidades encuentra el proyecto que las tiene", async () => {
  const repo = repoWith([
    { _id: "arq", jobs: ["Arquitectura"], skills: ["Calles", "Puentes", "Casas", "Edificios"] },
    { _id: "bio", jobs: ["Biología"], skills: ["Compostaje"] },
  ]);
  for (const skills of [["calles"], ["calles", "puentes"], ["calles", "puentes", "casas", "edificios"]]) {
    const page = await repo.feedPage({ filter: { ...NO_FILTER, careers: ["arquitectura"], skills }, limit: 10, offset: 0 });
    expect(page.projects.map((p) => p.id)).toEqual(["arq"]);
  }
});

test("las opciones de habilidad con varias carreras son las de cualquiera de ellas", async () => {
  const repo = repoWith([
    { _id: "arq", jobs: ["Arquitectura"], skills: ["Calles"] },
    { _id: "bio", jobs: ["Biología"], skills: ["Compostaje"] },
    { _id: "gas", jobs: ["Gastronomía"], skills: ["Postres"] },
  ]);
  const options = await repo.filterOptions({ careers: ["arquitectura", "biologia"], onlyOpen: false });
  expect(options.skills.map((o) => o.key)).toEqual(["calles", "compostaje"]);
});
