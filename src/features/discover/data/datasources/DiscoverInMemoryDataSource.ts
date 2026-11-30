import { DummyData } from "@/src/core/data/dummyData";
import { Row } from "@/src/core/roble/guard";
import { TABLES } from "@/src/core/roble/tables";
import { DiscoverDataSource } from "./DiscoverDataSource";
import { filterOptions, searchProjects } from "./discoverFilter";

// El feed en memoria: las mismas filas que devolvería Roble, con el filtro
// hecho en JS por `discoverFilter` (en Roble lo hace el SQL de las consultas
// guardadas).
export class DiscoverInMemoryDataSource implements DiscoverDataSource {
  constructor(private readonly data: DummyData) {}

  queryFeed(params: Parameters<DiscoverDataSource["queryFeed"]>[0]) {
    return this.querySearch({ ...params, text: "" });
  }

  async querySearch(params: Parameters<DiscoverDataSource["querySearch"]>[0]) {
    await this.data.delay();
    return searchProjects(this.projects(), this.data.table(TABLES.projectMember), params);
  }

  async queryFilterOptions(params: Parameters<DiscoverDataSource["queryFilterOptions"]>[0]) {
    await this.data.delay();
    return filterOptions(this.projects(), params);
  }

  async readProject(projectId: string) {
    await this.data.delay();
    const row = this.projects().find((p) => p._id === projectId);
    return row ? { ...row } : null;
  }

  async readSaved(userId: string) {
    await this.data.delay();
    return this.data
      .table(TABLES.projectSaved)
      .filter((r) => r.user_id === userId)
      .map((r) => ({ ...r }));
  }

  async createSaved(row: Row) {
    await this.data.delay();
    this.data.table(TABLES.projectSaved).push({ _id: this.data.nextId("sv"), ...row });
  }

  async deleteSaved(id: string) {
    await this.data.delay();
    const rows = this.data.table(TABLES.projectSaved);
    const index = rows.findIndex((r) => r._id === id);
    if (index >= 0) rows.splice(index, 1);
  }

  private projects() {
    return this.data.table(TABLES.project);
  }
}
