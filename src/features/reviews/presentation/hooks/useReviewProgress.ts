import { useCallback, useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { ReviewRepository } from "../../domain/repositories/ReviewRepository";

// Cuántas personas del proyecto ya tienen reseña, de cuántas se pueden reseñar.
// `null` mientras carga o si falló: la entrada que lo usa simplemente no se ve.
export function useReviewProgress(projectId: string, enabled: boolean) {
  const repo = useInject<ReviewRepository>(TOKENS.ReviewRepo);
  const [progress, setProgress] = useState<{ reviewed: number; total: number } | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    Promise.all([repo.reviewableMembers(projectId), repo.reviewsForProject(projectId)])
      .then(([team, reviews]) => {
        if (cancelled) return;
        const ids = new Set(team.map((m) => m.userId));
        setProgress({ total: ids.size, reviewed: reviews.filter((r) => ids.has(r.revieweeId)).length });
      })
      .catch(() => {
        if (!cancelled) setProgress(null);
      });
    return () => {
      cancelled = true;
    };
  }, [repo, projectId, enabled, version]);

  return { progress: enabled ? progress : null, reload };
}
