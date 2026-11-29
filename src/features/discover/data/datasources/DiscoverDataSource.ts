import { Row } from "@/src/core/roble/guard";

// Lo que la feature necesita que alguien sepa hablar sobre `project` (lectura) y
// `project_saved`. Devuelve filas tal como llegan; convertirlas es del repositorio.
export interface DiscoverDataSource {
  // `proyectos_filtrados`: listas de claves normalizadas; vacía es «todas».
  queryFeed(params: { careers: string[]; skills: string[]; onlyOpen: boolean; limit: number; offset: number }): Promise<Row[]>;
  // `buscar_proyectos`: el texto normalizado ('' = sin condición) y los mismos
  // filtros que `queryFeed`.
  querySearch(params: {
    text: string;
    careers: string[];
    skills: string[];
    onlyOpen: boolean;
    limit: number;
    offset: number;
  }): Promise<Row[]>;
  // `opciones_filtros_proyectos`.
  queryFilterOptions(params: { careers: string[]; onlyOpen: boolean }): Promise<Row[]>;
  readProject(projectId: string): Promise<Row | null>;
  readSaved(userId: string): Promise<Row[]>;
  createSaved(row: Row): Promise<void>;
  deleteSaved(id: string): Promise<void>;
}
