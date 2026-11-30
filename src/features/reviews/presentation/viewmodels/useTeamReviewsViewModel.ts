import { useCallback, useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { usePeople } from "@/src/features/members/presentation/hooks/usePeopleNames";
import { isOpen, isOwnedBy, Project } from "@/src/features/projects/domain/entities/Project";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { TaskRepository } from "@/src/features/tasks/domain/repositories/TaskRepository";
import { MemberReview, ReviewableMember, reviewBodyError } from "../../domain/entities/MemberReview";
import { ReviewRepository } from "../../domain/repositories/ReviewRepository";

// Una persona en «Reseñar al equipo»: quién es, cuánto hizo y su reseña (si ya
// la tiene) o el borrador que se está escribiendo.
export type TeamReviewRow = {
  userId: string;
  name: string;
  photo: string | null;
  left: boolean;
  // Tareas suyas terminadas en el proyecto; `null` si no se pudieron leer.
  tasksDone: number | null;
  review: MemberReview | null;
  // Se está escribiendo: no tiene reseña o se pidió editarla.
  editing: boolean;
  draft: string;
  saving: boolean;
  error: string | null;
};

// «Reseñar al equipo» (el creador, con el proyecto cerrado): una fila por quien
// estuvo en el proyecto, con su reseña o un borrador. Guardar crea o edita; las
// reglas las vuelve a validar el repositorio.
export function useTeamReviewsViewModel(projectId: string) {
  const reviewsRepo = useInject<ReviewRepository>(TOKENS.ReviewRepo);
  const projects = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const tasks = useInject<TaskRepository>(TOKENS.TaskRepo);
  const { currentUser } = useSession();
  const show = useSnackbar();
  const userId = currentUser()?.userId ?? null;

  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ReviewableMember[]>([]);
  const [reviews, setReviews] = useState<Record<string, MemberReview>>({});
  const [doneBy, setDoneBy] = useState<Record<string, number> | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [found, team, written] = await Promise.all([
          projects.getProject(projectId),
          reviewsRepo.reviewableMembers(projectId),
          reviewsRepo.reviewsForProject(projectId),
        ]);
        if (cancelled) return;
        setProject(found);
        setMembers(team);
        setReviews(Object.fromEntries(written.map((r) => [r.revieweeId, r])));
        setError(null);
      } catch (e) {
        if (!cancelled) setError(messageOf(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
      // Cuántas tareas terminó cada quien: ayuda a escribir, no es imprescindible.
      try {
        const all = await tasks.getTasks(projectId);
        if (cancelled) return;
        const counts: Record<string, number> = {};
        for (const t of all) if (t.status === "done" && t.assigneeId) counts[t.assigneeId] = (counts[t.assigneeId] ?? 0) + 1;
        setDoneBy(counts);
      } catch {
        if (!cancelled) setDoneBy(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projects, reviewsRepo, tasks, projectId, version]);

  const people = usePeople(members.map((m) => m.userId));

  // Por qué no se puede reseñar, o `null` si se puede.
  const blocked = !project
    ? null
    : !isOwnedBy(project, userId)
      ? "Solo el creador del proyecto puede reseñar al equipo."
      : isOpen(project)
        ? "Podrás reseñar al equipo cuando cierres el proyecto."
        : null;

  const rows: TeamReviewRow[] = members.map((m) => {
    const review = reviews[m.userId] ?? null;
    return {
      userId: m.userId,
      name: people.nameOf(m.userId) ?? "Otra persona",
      photo: people.photoOf(m.userId),
      left: m.left,
      tasksDone: doneBy ? (doneBy[m.userId] ?? 0) : null,
      review,
      editing: !review || !!editing[m.userId],
      draft: drafts[m.userId] ?? review?.body ?? "",
      saving: saving === m.userId,
      error: errors[m.userId] ?? null,
    };
  });

  const setDraft = (memberId: string, text: string) => {
    setDrafts((d) => ({ ...d, [memberId]: text }));
    setErrors(({ [memberId]: _, ...rest }) => rest);
  };

  const startEditing = (memberId: string) => setEditing((e) => ({ ...e, [memberId]: true }));

  const cancelEditing = (memberId: string) => {
    setEditing(({ [memberId]: _, ...rest }) => rest);
    setDrafts(({ [memberId]: _, ...rest }) => rest);
    setErrors(({ [memberId]: _, ...rest }) => rest);
  };

  // `true` si quedó guardada; si no, el motivo queda en la fila.
  const save = async (memberId: string): Promise<boolean> => {
    const row = rows.find((r) => r.userId === memberId);
    if (!row || !userId || saving) return false;
    const problem = reviewBodyError(row.draft);
    if (problem) {
      setErrors((e) => ({ ...e, [memberId]: problem }));
      return false;
    }
    setSaving(memberId);
    try {
      const saved = await reviewsRepo.saveReview({ projectId, revieweeId: memberId, reviewerId: userId, body: row.draft });
      setReviews((r) => ({ ...r, [memberId]: saved }));
      cancelEditing(memberId);
      show(`Guardamos la reseña de ${row.name}.`);
      return true;
    } catch (e) {
      setErrors((x) => ({ ...x, [memberId]: messageOf(e) }));
      return false;
    } finally {
      setSaving(null);
    }
  };

  const reviewed = rows.filter((r) => r.review !== null).length;

  return {
    project,
    rows,
    reviewed,
    total: rows.length,
    blocked,
    loading,
    error,
    reload,
    setDraft,
    startEditing,
    cancelEditing,
    save,
  };
}
