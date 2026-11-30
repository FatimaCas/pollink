import { Row } from "@/src/core/roble/guard";

// Lo que la feature necesita que alguien sepa hablar sobre `member_review`.
// Devuelve filas tal como llegan; convertirlas y decidir es del repositorio.
export interface ReviewDataSource {
  // Filas de `member_review` que cumplen los filtros (por igualdad).
  readReviews(filters: Row): Promise<Row[]>;
  createReview(row: Row): Promise<Row>;
  // Escribe solo las columnas de `fields` en la fila `id`.
  updateReview(id: string, fields: Row): Promise<void>;
  // La fila del proyecto (creador y estado), o `null`.
  readProject(projectId: string): Promise<Row | null>;
  // Las filas de `project_member` del proyecto, en cualquier estado.
  readStays(projectId: string): Promise<Row[]>;
}
