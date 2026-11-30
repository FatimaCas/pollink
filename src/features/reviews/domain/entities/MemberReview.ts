// La reseña que deja el creador de un proyecto sobre el trabajo de una persona
// del equipo (`member_review`). Se escribe con el proyecto cerrado, se puede
// editar después y se muestra en el historial de colaboración de la persona.
export interface MemberReview {
  id: string;
  projectId: string;
  // Quien la escribió: el creador del proyecto (`_owner` de la fila).
  reviewerId: string;
  // De quién habla.
  revieweeId: string;
  body: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

// Alguien a quien se puede reseñar: tuvo al menos una estancia en el proyecto y
// no es su creador. `left` = ya no está (salió o lo quitaron).
export interface ReviewableMember {
  userId: string;
  left: boolean;
}

export const REVIEW_MAX_LENGTH = 500;

// El texto tal como se guarda: sin espacios sobrantes ni líneas vacías de más.
export function cleanReviewBody(body: string): string {
  return body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Qué impide guardar `body`, o `null` si se puede.
export function reviewBodyError(body: string): string | null {
  const clean = cleanReviewBody(body);
  if (clean === "") return "Escribe la reseña.";
  if (clean.length > REVIEW_MAX_LENGTH) return `La reseña no puede pasar de ${REVIEW_MAX_LENGTH} caracteres.`;
  return null;
}

// Editada: cambió más de un minuto después de escrita (la primera escritura deja
// las dos fechas casi iguales).
export function isEdited(review: MemberReview): boolean {
  if (!review.createdAt || !review.updatedAt) return false;
  return review.updatedAt.getTime() - review.createdAt.getTime() > 60_000;
}
