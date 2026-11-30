import { guardRoble, parseDate, Row, textOrNull } from "@/src/core/roble/guard";
import { Clock, systemClock } from "@/src/core/utils/clock";
import { cleanReviewBody, MemberReview, ReviewableMember, reviewBodyError } from "../../domain/entities/MemberReview";
import { ReviewsFailure } from "../../domain/ReviewsFailure";
import { ReviewRepository } from "../../domain/repositories/ReviewRepository";
import { ReviewDataSource } from "../datasources/ReviewDataSource";

// Reglas de las reseñas del creador: decide y traduce, no habla con Roble.
//
// Quién escribió una reseña sale de `_owner`, que pone Roble e ignora lo que
// mande el cliente: así nadie puede firmar una reseña a nombre de otro.
export class ReviewRepositoryImpl implements ReviewRepository {
  constructor(
    private readonly source: ReviewDataSource,
    private readonly clock: Clock = systemClock,
  ) {}

  async reviewsOf(userId: string) {
    if (!userId) return [];
    return newestFirst((await this.rows({ reviewee_id: userId })).map(toReview).filter(isValid));
  }

  async reviewsForProject(projectId: string) {
    if (!projectId) return [];
    const reviews = (await this.rows({ project_id: projectId })).map(toReview).filter(isValid);
    // La tabla impide duplicados (UNIQUE); si aun así llegara más de una (filas
    // de antes de la restricción, el modo local), vale la última.
    const latest = new Map<string, MemberReview>();
    for (const review of newestFirst(reviews)) if (!latest.has(review.revieweeId)) latest.set(review.revieweeId, review);
    return [...latest.values()];
  }

  async reviewableMembers(projectId: string) {
    const [project, stays] = await Promise.all([this.project(projectId), this.guard(() => this.source.readStays(projectId))]);
    const ownerId = textOrNull(project?._owner);
    // Una entrada por persona; `left` solo si ninguna de sus estancias sigue activa.
    const people = new Map<string, ReviewableMember>();
    for (const stay of stays) {
      const userId = textOrNull(stay.user_id);
      if (!userId || userId === ownerId || isOwnerRole(stay.role)) continue;
      const active = String(stay.status ?? "") === "active";
      const known = people.get(userId);
      people.set(userId, { userId, left: known ? known.left && !active : !active });
    }
    return [...people.values()];
  }

  async saveReview({ projectId, revieweeId, reviewerId, body }: { projectId: string; revieweeId: string; reviewerId: string; body: string }) {
    if (!reviewerId) throw new ReviewsFailure("Necesitas una cuenta para reseñar.");
    const problem = reviewBodyError(body);
    if (problem) throw new ReviewsFailure(problem);
    if (revieweeId === reviewerId) throw new ReviewsFailure("No puedes reseñarte a ti mismo.");

    const project = await this.project(projectId);
    if (!project) throw new ReviewsFailure("El proyecto ya no existe.");
    if (textOrNull(project._owner) !== reviewerId) throw new ReviewsFailure("Solo el creador del proyecto puede reseñar al equipo.");
    if (String(project.status ?? "") !== "closed") throw new ReviewsFailure("Podrás reseñar al equipo cuando cierres el proyecto.");
    const team = await this.reviewableMembers(projectId);
    if (!team.some((m) => m.userId === revieweeId)) throw new ReviewsFailure("Esa persona no participó en el proyecto.");

    const now = this.clock().toISOString();
    const text = cleanReviewBody(body);
    // Lectura estricta: si falla, la excepción sube y no se crea un duplicado a ciegas.
    const existing = (await this.rows({ project_id: projectId, reviewee_id: revieweeId })).map(toReview).filter(isValid);
    const current = newestFirst(existing)[0];
    if (current) {
      await this.guard(() => this.source.updateReview(current.id, { body: text, updatedAt: now }));
      return { ...current, body: text, updatedAt: new Date(now) };
    }
    const row = await this.guard(() =>
      this.source.createReview({ project_id: projectId, reviewee_id: revieweeId, body: text, createdAt: now, updatedAt: now }),
    );
    // Si Roble no devolvió `_owner`, es quien acaba de escribirla.
    return toReview({ _owner: reviewerId, ...row, project_id: projectId, reviewee_id: revieweeId, body: text, createdAt: now, updatedAt: now });
  }

  private async project(projectId: string) {
    if (!projectId) return null;
    return this.guard(() => this.source.readProject(projectId));
  }

  private rows(filters: Row) {
    return this.guard(() => this.source.readReviews(filters));
  }

  private guard<T>(action: () => Promise<T>) {
    return guardRoble(action, (message) => new ReviewsFailure(message));
  }
}

function toReview(row: Row): MemberReview {
  return {
    id: String(row._id ?? ""),
    projectId: String(row.project_id ?? ""),
    reviewerId: String(row._owner ?? ""),
    revieweeId: String(row.reviewee_id ?? ""),
    body: String(row.body ?? "").trim(),
    createdAt: textOrNull(row.createdAt) ? parseDate(row.createdAt) : null,
    updatedAt: textOrNull(row.updatedAt) ? parseDate(row.updatedAt) : null,
  };
}

// Una fila sin proyecto, sin persona o sin texto no se muestra.
const isValid = (review: MemberReview) => review.projectId !== "" && review.revieweeId !== "" && review.body !== "";

const timeOf = (review: MemberReview) => (review.updatedAt ?? review.createdAt)?.getTime() ?? 0;

function newestFirst(reviews: MemberReview[]) {
  return [...reviews].sort((a, b) => timeOf(b) - timeOf(a));
}

// ¿La estancia es del creador? `role` es jsonb `{name}`; puede llegar como
// objeto, texto JSON o texto suelto. Lo que no se reconoce no es creador (igual
// que `roleOf` de members, que vive en su `data/` y no se puede importar).
function isOwnerRole(raw: unknown): boolean {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      value = { name: value };
    }
  }
  const name = value && typeof value === "object" ? String((value as { name?: unknown }).name ?? "") : "";
  return name === "owner" || name === "creador";
}
