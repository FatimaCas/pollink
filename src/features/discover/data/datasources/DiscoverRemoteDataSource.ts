import { RobleClient } from "@/src/core/roble/RobleClient";
import { Row } from "@/src/core/roble/guard";
import { QUERIES, TABLES } from "@/src/core/roble/tables";
import { DiscoverDataSource } from "./DiscoverDataSource";
import { filterOptions, searchProjects } from "./discoverFilter";

// Una lista de claves como un solo parámetro de texto: el SQL la separa con
// `string_to_array($n, ',')`. Una clave normalizada nunca lleva comas.
const asParam = (keys: string[]) => keys.join(",");

// Habla con Roble. No decide nada y deja subir las excepciones.
//
// Las consultas guardadas exigen sesión (sin ella responden 401, aunque sea una
// de invitado). `project` y `project_member` son tablas públicas, así que sin
// sesión el catálogo se lee de ellas y se filtra aquí (`discoverFilter`). Con
// sesión, el filtro y la paginación los hace el servidor.
export class DiscoverRemoteDataSource implements DiscoverDataSource {
  constructor(private readonly client: RobleClient) {}

  private get anonymousCatalog() {
    return !this.client.db.isLoggedIn;
  }

  // Los miembros son un adorno (el número en la tarjeta): si `project_member`
  // no se puede leer sin sesión (Roble responde 403 si la tabla no está marcada
  // como pública), el catálogo se muestra igual, sin ese número.
  private async publicCatalog() {
    const [projects, members] = await Promise.all([
      this.client.db.publicRead(TABLES.project),
      this.client.db.publicRead(TABLES.projectMember).catch(() => null),
    ]);
    return { projects: projects as Row[], members: members as Row[] | null };
  }

  async queryFeed({ careers, skills, onlyOpen, limit, offset }: Parameters<DiscoverDataSource["queryFeed"]>[0]) {
    if (this.anonymousCatalog) {
      const { projects, members } = await this.publicCatalog();
      return searchProjects(projects, members, { text: "", careers, skills, onlyOpen, limit, offset });
    }
    const result = await this.client.db.executeQueryByName(QUERIES.filteredProjects, [
      asParam(careers),
      asParam(skills),
      onlyOpen ? "true" : "false",
      limit,
      offset,
    ]);
    return result.rows;
  }

  async querySearch({ text, careers, skills, onlyOpen, limit, offset }: Parameters<DiscoverDataSource["querySearch"]>[0]) {
    if (this.anonymousCatalog) {
      const { projects, members } = await this.publicCatalog();
      return searchProjects(projects, members, { text, careers, skills, onlyOpen, limit, offset });
    }
    const result = await this.client.db.executeQueryByName(QUERIES.searchProjects, [
      text,
      asParam(careers),
      asParam(skills),
      onlyOpen ? "true" : "false",
      limit,
      offset,
    ]);
    return result.rows;
  }

  async queryFilterOptions({ careers, onlyOpen }: Parameters<DiscoverDataSource["queryFilterOptions"]>[0]) {
    if (this.anonymousCatalog) {
      return filterOptions((await this.publicCatalog()).projects, { careers, onlyOpen });
    }
    const result = await this.client.db.executeQueryByName(QUERIES.filterOptions, [asParam(careers), onlyOpen ? "true" : "false"]);
    return result.rows;
  }

  async readProject(projectId: string) {
    const rows = await this.client.readPublicOrPrivate(TABLES.project, { _id: projectId });
    return rows[0] ?? null;
  }

  readSaved(userId: string) {
    return this.client.db.read(TABLES.projectSaved, { user_id: userId });
  }

  async createSaved(row: Row) {
    await this.client.db.create(TABLES.projectSaved, row);
  }

  async deleteSaved(id: string) {
    await this.client.db.delete(TABLES.projectSaved, id);
  }
}
