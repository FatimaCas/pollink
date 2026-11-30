import { useCallback } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { TaskRepository } from "@/src/features/tasks/domain/repositories/TaskRepository";
import { isOwner, ProjectMember } from "../../domain/entities/ProjectMember";
import { MembersRepository } from "../../domain/repositories/MembersRepository";

// Salir y quitar, sobre una lista de miembros ya cargada. Lo comparten la
// pestaña Miembros y la acción «Quitar» del perfil, sin cargar nada de más.
// Las acciones devuelven null si salió bien o el mensaje de error.
export function useMemberActions(projectId: string, members: ProjectMember[]) {
  const repo = useInject<MembersRepository>(TOKENS.MembersRepo);
  const tasks = useInject<TaskRepository>(TOKENS.TaskRepo);
  const { currentUser } = useSession();

  const userId = currentUser()?.userId ?? null;
  const me = members.find((m) => m.userId === userId);
  const iAmCreator = !!me && isOwner(me);
  // Salir: quien está en el proyecto y no es el creador. Quitar: solo el
  // creador, a cualquiera menos a sí mismo (el dominio vuelve a validarlo).
  const canLeave = !!me && !iAmCreator;
  const canRemove = useCallback(
    (member: ProjectMember) => iAmCreator && member.userId !== userId && !isOwner(member),
    [iAmCreator, userId],
  );

  // Ya fuera, libera sus tareas sin terminar. Es limpieza: si falla, la
  // persona ya salió y las tareas siguen reservadas hasta que alguien las suelte.
  const releaseTasksOf = useCallback(
    async (memberId: string) => {
      try {
        await tasks.releaseUnfinishedTasks({ projectId, userId: memberId });
      } catch {
        /* limpieza best-effort */
      }
    },
    [tasks, projectId],
  );

  const leave = useCallback(async (): Promise<string | null> => {
    if (!userId || !canLeave) return "No puedes salir de este proyecto.";
    try {
      await repo.leave({ projectId, userId });
    } catch (e) {
      return messageOf(e);
    }
    await releaseTasksOf(userId);
    return null;
  }, [repo, projectId, userId, canLeave, releaseTasksOf]);

  const remove = useCallback(
    async (member: ProjectMember): Promise<string | null> => {
      if (!userId || !canRemove(member)) return "No puedes quitar a esta persona.";
      try {
        await repo.remove({ projectId, memberUserId: member.userId, requestedBy: userId });
      } catch (e) {
        return messageOf(e);
      }
      await releaseTasksOf(member.userId);
      return null;
    },
    [repo, projectId, userId, canRemove, releaseTasksOf],
  );

  return { userId, canLeave, canRemove, leave, remove };
}
