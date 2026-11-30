import { DummyData, matchesRow } from "@/src/core/data/dummyData";
import { Row } from "@/src/core/roble/guard";
import { TABLES } from "@/src/core/roble/tables";
import { ReviewDataSource } from "./ReviewDataSource";

// `member_review` en memoria: las mismas filas que devolvería Roble. Como Roble,
// pone `_owner` (quien tiene la sesión) al crear.
export class ReviewInMemoryDataSource implements ReviewDataSource {
  constructor(private readonly data: DummyData) {}

  async readReviews(filters: Row) {
    await this.data.delay();
    return this.data
      .table(TABLES.memberReview)
      .filter((r) => matchesRow(r, filters))
      .map((r) => ({ ...r }));
  }

  async createReview(row: Row) {
    await this.data.delay();
    const created = { _id: this.data.nextId("rv"), _owner: this.data.session?.userId ?? null, ...row };
    this.data.table(TABLES.memberReview).push(created);
    return { ...created };
  }

  async updateReview(id: string, fields: Row) {
    await this.data.delay();
    const row = this.data.table(TABLES.memberReview).find((r) => r._id === id);
    if (!row) throw new Error("La reseña no existe.");
    Object.assign(row, fields);
  }

  async readProject(projectId: string) {
    await this.data.delay();
    const row = this.data.table(TABLES.project).find((r) => r._id === projectId);
    return row ? { ...row } : null;
  }

  async readStays(projectId: string) {
    await this.data.delay();
    return this.data
      .table(TABLES.projectMember)
      .filter((r) => r.project_id === projectId)
      .map((r) => ({ ...r }));
  }
}
