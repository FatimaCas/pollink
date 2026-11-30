import { RobleClient } from "@/src/core/roble/RobleClient";
import { Row } from "@/src/core/roble/guard";
import { TABLES } from "@/src/core/roble/tables";
import { ReviewDataSource } from "./ReviewDataSource";

// Habla con Roble sobre `member_review`. No decide nada y deja subir las
// excepciones. La tabla no es pública: un invitado no ve reseñas.
export class ReviewRemoteDataSource implements ReviewDataSource {
  constructor(private readonly client: RobleClient) {}

  readReviews(filters: Row) {
    return this.client.readPublicOrPrivate(TABLES.memberReview, filters);
  }

  createReview(row: Row) {
    return this.client.db.create(TABLES.memberReview, row);
  }

  async updateReview(id: string, fields: Row) {
    await this.client.db.update(TABLES.memberReview, id, fields);
  }

  async readProject(projectId: string) {
    const rows = await this.client.readPublicOrPrivate(TABLES.project, { _id: projectId });
    return rows[0] ?? null;
  }

  readStays(projectId: string) {
    return this.client.readPublicOrPrivate(TABLES.projectMember, { project_id: projectId });
  }
}
