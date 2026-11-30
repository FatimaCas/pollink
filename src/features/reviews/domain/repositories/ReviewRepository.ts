import { MemberReview, ReviewableMember } from "../entities/MemberReview";

// El contrato de las reseñas del creador. Los errores llegan como `ReviewsFailure`.
//
// Reglas (las valida `saveReview`, no la pantalla):
// - Solo reseña el creador del proyecto, y solo con el proyecto cerrado.
// - A quien tuvo alguna estancia en el proyecto, aunque ya no esté; nunca a sí mismo.
// - Una reseña por persona y proyecto: guardar otra vez la edita. La tabla lo
//   garantiza (UNIQUE), y se busca antes de crear para editar en vez de chocar.
export interface ReviewRepository {
  // Las reseñas que recibió `userId`, en todos sus proyectos. Para el historial.
  reviewsOf(userId: string): Promise<MemberReview[]>;

  // Las reseñas de un proyecto, una por persona.
  reviewsForProject(projectId: string): Promise<MemberReview[]>;

  // Quiénes se pueden reseñar en el proyecto: todos los que tuvieron una
  // estancia, menos el creador, una vez cada quien.
  reviewableMembers(projectId: string): Promise<ReviewableMember[]>;

  // Crea la reseña de `revieweeId` o, si ya existe, la edita. Devuelve la guardada.
  saveReview(params: { projectId: string; revieweeId: string; reviewerId: string; body: string }): Promise<MemberReview>;
}
