import { useCallback, useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { isOpen, isOwnedBy, Project } from "@/src/features/projects/domain/entities/Project";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";

// Un proyecto anterior y por qué lo es: cerró, o la persona salió (o la
// quitaron) mientras sigue abierto.
export type PreviousProject = { project: Project; created: boolean; left: boolean };

// El historial de colaboración de `userId` (B7), en las secciones de Imker
// (`collaboration_history_page`):
// - «Colaborando ahora»: abiertos donde es colaboradora activa.
// - «Proyectos creados»: abiertos que creó.
// - «Proyectos anteriores»: los cerrados, creados o no. A diferencia de Imker,
//   también los abiertos de los que salió: son colaboración pasada y, si no,
//   no saldrían en ninguna sección.
// Con `onlyPrevious` solo la última (lo que ve quien decide una solicitud).
export function useCollaborationHistoryViewModel(userId: string, onlyPrevious: boolean) {
  const repo = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const [collaborating, setCollaborating] = useState<Project[]>([]);
  const [created, setCreated] = useState<Project[]>([]);
  const [previous, setPrevious] = useState<PreviousProject[]>([]);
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
        // Todas sus estancias, en cualquier estado, y aparte las activas.
        const [all, current] = await Promise.all([repo.getProjectsParticipatedBy(userId), repo.getProjectsOfPerson(userId)]);
        if (cancelled) return;
        const active = new Set(current.map((p) => p.id));
        const owned = (p: Project) => isOwnedBy(p, userId);
        setCreated(all.filter((p) => owned(p) && isOpen(p)));
        setCollaborating(all.filter((p) => !owned(p) && isOpen(p) && active.has(p.id)));
        setPrevious(
          all
            .filter((p) => !isOpen(p) || (!owned(p) && !active.has(p.id)))
            // Salió: no la creó y ya no tiene estancia activa (cerrado o no).
            .map((p) => ({ project: p, created: owned(p), left: !owned(p) && !active.has(p.id) })),
        );
        setError(null);
      } catch (e) {
        if (!cancelled) setError(messageOf(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, userId, version]);

  const total = (onlyPrevious ? 0 : collaborating.length + created.length) + previous.length;
  return { collaborating, created, previous, total, onlyPrevious, loading, error, reload };
}
