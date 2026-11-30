import { useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { ProjectRepository } from "../../domain/repositories/ProjectRepository";

// El título de un proyecto, para cabeceras. `null` mientras llega o si no se
// pudo leer: es un adorno, así que un fallo no se muestra.
export function useProjectTitle(projectId: string): string | null {
  const projects = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    projects
      .getProject(projectId)
      .then((p) => {
        if (!cancelled) setTitle(p?.title ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [projects, projectId]);

  return title;
}
