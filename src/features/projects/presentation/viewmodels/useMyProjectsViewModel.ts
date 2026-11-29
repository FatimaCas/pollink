import { useCallback, useEffect, useState } from "react";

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

  const [owned, setOwned] = useState<Project[]>([]);
  const [joined, setJoined] = useState<Project[]>([]);
  const [loading, setLoading] = useState(userId !== null);
  const [error, setError] = useState<string | null>(null);
  const [invitationCount, setInvitationCount] = useState(0);
  // Solicitudes pendientes de cada proyecto propio («(N) Solicitudes»).
  const [requestCounts, setRequestCounts] = useState<Record<string, number>>({});
  // Proyectos a los que se postuló y aún no le responden («Pendientes»).
  const [applied, setApplied] = useState<Project[]>([]);

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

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
        setOwned(mine);
        setJoined(all.filter((p) => p.ownerId !== userId));
        setError(null);
        const memberOf = new Set(all.map((p) => p.id));
        // Lo de abajo son avisos: si algo falla, la lista se muestra igual.
        try {
          const counts = await Promise.all(mine.map((p) => requests.pendingCount(p.id)));
          if (!cancelled) setRequestCounts(Object.fromEntries(mine.map((p, i) => [p.id, counts[i]])));
        } catch {
          if (!cancelled) setRequestCounts({});
        }
        try {
          const pendingIds = (await requests.requestsOf(userId))
            .filter((r) => isPendingRequest(r) && !memberOf.has(r.projectId))
            .map((r) => r.projectId);
          const appliedTo = await repo.getProjects(pendingIds);
          if (!cancelled) setApplied(appliedTo);
        } catch {
          if (!cancelled) setApplied([]);
        }
        // Cuántas invitaciones puede responder (el número junto a
        // «Invitaciones»). Es un aviso: si falla, se muestra sin número.
        try {
          const pending = await invitations.pendingFor(userId);
          const invited = await repo.getProjects(pending.map((i) => i.projectId));
          if (cancelled) return;
          const open = new Set(invited.filter(isOpen).map((p) => p.id));
          setInvitationCount(answerable(pending, open, memberOf).length);
        } catch {
          if (!cancelled) setInvitationCount(0);
        }
      } catch (e) {
        if (!cancelled) setError(messageOf(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, invitations, requests, userId, version]);

  const needsAccount = userId === null;
  return {
    needsAccount,
    // Lo leído con otra cuenta no se muestra a quien ya no la tiene.
    owned: needsAccount ? [] : owned,
    joined: needsAccount ? [] : joined,
    loading: needsAccount ? false : loading,
    error: needsAccount ? null : error,
    invitationCount: needsAccount ? 0 : invitationCount,
    requestCounts: needsAccount ? {} : requestCounts,
    applied: needsAccount ? [] : applied,
    reload,
    // Lleva al login (o al registro) a quien no tiene cuenta.
    signIn: ensureLoggedIn,
  };
}
