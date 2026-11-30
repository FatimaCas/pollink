import { useCallback, useEffect } from "react";
import { useReloadable } from "@/src/core/hooks/useReloadable";
import { useScopedState } from "@/src/core/hooks/useScopedState";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { DiscoverProject } from "../../domain/entities/DiscoverProject";
import { DiscoverRepository } from "../../domain/repositories/DiscoverRepository";
import { useSavedStore } from "./useSavedToggle";

// «Guardados»: los proyectos que la persona marcó, el más reciente primero.
// Quitar uno lo saca al instante y lo devuelve si el servidor falla.
export function useSavedProjectsViewModel() {
  const repo = useInject<DiscoverRepository>(TOKENS.DiscoverRepo);
  const projectsRepo = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const session = useSession();
  const snackbar = useSnackbar();
  const saved = useSavedStore();
  const userId = session.user?.userId ?? null;

  // Los guardados son de una cuenta: al cambiar la sesión se vacían y vuelven a cargar.
  const [state, setState] = useScopedState(userId, { projects: [] as DiscoverProject[], loading: true, error: null as string | null });
  const { projects, loading, error } = state;
  const setProjects = useCallback(
    (update: (current: DiscoverProject[]) => DiscoverProject[]) => setState((s) => ({ ...s, projects: update(s.projects) })),
    [setState],
  );
  const { version, reload, refreshing, settled } = useReloadable();

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const loaded = await withMemberCounts(await repo.savedProjects(userId), projectsRepo);
        if (cancelled) return;
        setState((s) => ({ ...s, projects: loaded, error: null }));
      } catch (e) {
        if (!cancelled) setState((s) => ({ ...s, error: messageOf(e) }));
      } finally {
        if (!cancelled) {
          setState((s) => ({ ...s, loading: false }));
          settled();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, projectsRepo, userId, version, setState, settled]);

  const unsave = useCallback(
    async (project: DiscoverProject) => {
      const me = session.currentUser()?.userId;
      if (!me) return;
      setProjects((current) => current.filter((p) => p.id !== project.id));
      saved.set(project.id, false);
      try {
        await repo.unsave({ userId: me, projectId: project.id });
      } catch (e) {
        snackbar(messageOf(e), { error: true });
        saved.set(project.id, true);
        reload();
      }
    },
    [repo, session, snackbar, saved, setProjects, reload],
  );

  // Sin sesión no hay guardados: ni se carga ni se espera.
  return { projects: userId ? projects : [], loading: userId ? loading : false, error: userId ? error : null, refreshing, reload, unsave };
}

// La tarjeta de la pestaña Proyectos muestra los miembros; el proyecto guardado
// no los trae, así que se leen aparte. Si falla, la lista sale igual, sin ellos.
async function withMemberCounts(projects: DiscoverProject[], projectsRepo: ProjectRepository) {
  const missing = projects.filter((p) => p.memberCount == null).map((p) => p.id);
  if (missing.length === 0) return projects;
  try {
    const counts = new Map((await projectsRepo.getProjects(missing)).map((p) => [p.id, p.memberCount]));
    return projects.map((p) => (p.memberCount == null ? { ...p, memberCount: counts.get(p.id) ?? null } : p));
  } catch {
    return projects;
  }
}
