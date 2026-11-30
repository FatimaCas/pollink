import { useCallback, useEffect, useMemo, useState } from "react";

import { useReloadable } from "@/src/core/hooks/useReloadable";
import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { UserProfile } from "@/src/features/profile/domain/entities/UserProfile";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { TrustRepository } from "@/src/features/trust/domain/repositories/TrustRepository";
import { isPending, JoinRequest } from "../../domain/entities/JoinRequest";
import { JoinRequestRepository } from "../../domain/repositories/JoinRequestRepository";

// Lo que la tarjeta de una solicitud cuenta de quien la hizo. Llega después de
// la lista, persona por persona; si algo no se pudo leer, queda sin ese dato.
export type ApplicantSummary = {
  profile: UserProfile | null;
  // Índice general de compromiso; `null` si no tiene historial o falló.
  commitment: number | null;
};

// Estado de la lista de solicitudes de un proyecto (la del creador): las
// pendientes y las ya resueltas por separado, el título del proyecto y, de cada
// aplicante, su perfil y su índice de compromiso para decidir de un vistazo.
export function useJoinRequestsViewModel(projectId: string) {
  const repo = useInject<JoinRequestRepository>(TOKENS.JoinRequestRepo);
  const profiles = useInject<ProfileRepository>(TOKENS.ProfileRepo);
  const trust = useInject<TrustRepository>(TOKENS.TrustRepo);
  const projects = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const { currentUser } = useSession();

  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [summaries, setSummaries] = useState<Record<string, ApplicantSummary>>({});
  const [projectTitle, setProjectTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { version, reload, refreshing, settled } = useReloadable();


  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await repo.requestsForProject(projectId);
        if (cancelled) return;
        setRequests(loaded);
        setError(null);
        // Los datos de cada aplicante llegan solos; la lista ya se puede ver. El
        // compromiso de todos sale de una sola lectura (dos consultas en total,
        // no dos por aplicante); si falla, la lista se muestra sin él.
        const userIds = [...new Set(loaded.map((r) => r.userId))];
        const scores = trust.getCommitmentScores(userIds);
        for (const userId of userIds) {
          void Promise.allSettled([profiles.getProfileOf(userId), scores]).then(([p, t]) => {
            if (cancelled) return;
            const summary: ApplicantSummary = {
              profile: p.status === "fulfilled" ? p.value : null,
              // Quien no tiene historial no aparece: sin dato, no 0.
              commitment: t.status === "fulfilled" ? (t.value[userId] ?? null) : null,
            };
            setSummaries((prev) => ({ ...prev, [userId]: summary }));
          });
        }
      } catch (e) {
        if (!cancelled) setError(messageOf(e));
      } finally {
        if (!cancelled) {
          setLoading(false);
          settled();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, profiles, trust, projectId, version, settled]);

  // El título es un adorno: si no se puede leer, la cabecera no lo muestra.
  useEffect(() => {
    let cancelled = false;
    projects
      .getProject(projectId)
      .then((p) => {
        if (!cancelled) setProjectTitle(p?.title ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [projects, projectId]);

  const userId = currentUser()?.userId ?? null;
  // `null` mientras llega su perfil. «Aplicante» solo si no tiene nombre.
  const nameOf = useCallback(
    (request: JoinRequest): string | null => {
      if (request.userId === userId) return "Tú";
      const summary = summaries[request.userId];
      if (!summary) return null;
      return summary.profile?.name || "Aplicante";
    },
    [userId, summaries],
  );

  const pending = useMemo(() => requests.filter(isPending), [requests]);
  const resolved = useMemo(() => requests.filter((r) => !isPending(r)), [requests]);
  const summaryOf = useCallback((request: JoinRequest): ApplicantSummary | undefined => summaries[request.userId], [summaries]);

  return {
    refreshing,
    requests,
    pending,
    resolved,
    projectTitle,
    summaryOf,
    loading,
    error,
    reload,
    nameOf,
  };
}
