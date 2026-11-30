import { useCallback, useEffect, useState } from "react";
import { useScopedState } from "@/src/core/hooks/useScopedState";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { answerable } from "@/src/features/invitations/domain/entities/ProjectInvitation";
import { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import { isPending as isPendingRequest } from "@/src/features/requests/domain/entities/JoinRequest";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import { isOpen, Project } from "../../domain/entities/Project";
import { ProjectRepository } from "../../domain/repositories/ProjectRepository";

// La pestaña Proyectos: «Mis proyectos» (los que creó, con cuántas solicitudes
// esperan respuesta) y «Otros proyectos» (en los que colabora hoy, a los que se
// postuló y sus invitaciones). Sin cuenta no hay nada que leer: la pantalla
// muestra el aviso para invitados (y sus guardados, que sí tiene).
export function useMyProjectsViewModel() {
  const repo = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const invitations = useInject<InvitationRepository>(TOKENS.InvitationRepo);
  const requests = useInject<JoinRequestRepository>(TOKENS.JoinRequestRepo);
  const { user, hasAccount, ensureLoggedIn } = useSession();
  const userId = hasAccount ? (user?.userId ?? null) : null;

  // Todo pertenece a una cuenta: si la sesión cambia con la pestaña montada,
  // vuelve a «cargando» y a vacío en vez de enseñar lo de la cuenta anterior.
  const [data, setData] = useScopedState(userId, {
    owned: [] as Project[],
    joined: [] as Project[],
    loading: true,
    refreshing: false,
    error: null as string | null,
    invitationCount: 0,
    // Solicitudes pendientes de cada proyecto propio («(N) Solicitudes»).
    requestCounts: {} as Record<string, number>,
    // Proyectos a los que se postuló y aún no le responden («Pendientes»).
    applied: [] as Project[],
  });
  const { owned, joined, loading, refreshing, error, invitationCount, requestCounts, applied } = data;
  const patch = useCallback((part: Partial<typeof data>) => setData((d) => ({ ...d, ...part })), [setData]);

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    patch({ refreshing: true });
    setVersion((v) => v + 1);
  }, [patch]);

  useEffect(() => {
    // Sin cuenta no se lee nada; lo que se muestra se calcula abajo.
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        // `getProjectsOfPerson` trae primero los creados: se separan por dueño.
        const all = await repo.getProjectsOfPerson(userId);
        if (cancelled) return;
        const mine = all.filter((p) => p.ownerId === userId);
        patch({ owned: mine, joined: all.filter((p) => p.ownerId !== userId), error: null });
        const memberOf = new Set(all.map((p) => p.id));
        // Lo de abajo son avisos: si algo falla, la lista se muestra igual.
        try {
          const counts = await Promise.all(mine.map((p) => requests.pendingCount(p.id)));
          if (!cancelled) patch({ requestCounts: Object.fromEntries(mine.map((p, i) => [p.id, counts[i]])) });
        } catch {
          if (!cancelled) patch({ requestCounts: {} });
        }
        try {
          const pendingIds = (await requests.requestsOf(userId))
            .filter((r) => isPendingRequest(r) && !memberOf.has(r.projectId))
            .map((r) => r.projectId);
          const appliedTo = await repo.getProjects(pendingIds);
          if (!cancelled) patch({ applied: appliedTo });
        } catch {
          if (!cancelled) patch({ applied: [] });
        }
        // Cuántas invitaciones puede responder (el número junto a
        // «Invitaciones»). Es un aviso: si falla, se muestra sin número.
        try {
          const pending = await invitations.pendingFor(userId);
          const invited = await repo.getProjects(pending.map((i) => i.projectId));
          if (cancelled) return;
          const open = new Set(invited.filter(isOpen).map((p) => p.id));
          patch({ invitationCount: answerable(pending, open, memberOf).length });
        } catch {
          if (!cancelled) patch({ invitationCount: 0 });
        }
      } catch (e) {
        if (!cancelled) patch({ error: messageOf(e) });
      } finally {
        if (!cancelled) patch({ loading: false, refreshing: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, invitations, requests, userId, version, patch]);

  const needsAccount = userId === null;
  return {
    needsAccount,
    // Lo leído con otra cuenta no se muestra a quien ya no la tiene.
    owned: needsAccount ? [] : owned,
    joined: needsAccount ? [] : joined,
    loading: needsAccount ? false : loading,
    refreshing: needsAccount ? false : refreshing,
    error: needsAccount ? null : error,
    invitationCount: needsAccount ? 0 : invitationCount,
    requestCounts: needsAccount ? {} : requestCounts,
    applied: needsAccount ? [] : applied,
    reload,
    // Lleva al login (o al registro) a quien no tiene cuenta.
    signIn: ensureLoggedIn,
  };
}
