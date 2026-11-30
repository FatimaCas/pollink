import { useCallback, useEffect, useRef, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { FollowRepository } from "../../domain/repositories/FollowRepository";

const NONE: ReadonlySet<string> = new Set();

// «Seguir» / «Siguiendo» de una persona. Cambia al instante y vuelve atrás si
// el servidor rechaza. Un invitado ve el botón, pero al tocarlo se le pide iniciar sesión.
// `userIds`: a quién se puede seguir desde esta pantalla (uno o varios).
export function useFollowToggle(userIds: string[]) {
  const repo = useInject<FollowRepository>(TOKENS.FollowRepo);
  const { currentUser, ensureLoggedIn } = useSession();
  const me = currentUser();
  const myId = me && !me.isAnonymous ? me.userId : null;

  const [following, setFollowing] = useState<ReadonlySet<string>>(NONE);
  // Los toques en curso: un segundo toque sobre la misma persona antes de que
  // el servidor conteste se ignora. Sin esto, el «deshacer» del primero puede
  // pisar lo que dejó el segundo.
  const writing = useRef(new Set<string>());
  // Lo tocado antes de que llegara la lista inicial: la respuesta no lo pisa.
  const touched = useRef(new Map<string, boolean>());
  const [error, setError] = useState<string | null>(null);
  // Sube cuando termina una escritura: las pantallas lo usan para releer contadores.
  const [settled, setSettled] = useState(0);

  useEffect(() => {
    if (!myId) return;
    let cancelled = false;
    touched.current = new Map();
    repo
      .followingIds(myId)
      .then((ids) => {
        if (cancelled) return;
        const next = new Set(ids);
        for (const [id, on] of touched.current) {
          if (on) next.add(id);
          else next.delete(id);
        }
        setFollowing(next);
      })
      // Sin la lista el botón queda en «Seguir»; no se rompe la pantalla.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // `followingIds` trae a todos los que sigue: no depende de `userIds`.
  }, [repo, myId]);

  const isFollowing = (userId: string) => !!myId && following.has(userId);

  const toggle = useCallback(
    async (userId: string) => {
      if (!ensureLoggedIn() || !myId || writing.current.has(userId)) return;
      writing.current.add(userId);
      const was = following.has(userId);
      const set = (value: boolean) => {
        touched.current.set(userId, value);
        setFollowing((current) => {
          const next = new Set(current);
          if (value) next.add(userId);
          else next.delete(userId);
          return next;
        });
      };
      set(!was);
      setError(null);
      try {
        if (was) await repo.unfollow({ followerId: myId, followedId: userId });
        else await repo.follow({ followerId: myId, followedId: userId });
      } catch (e) {
        set(was);
        setError(messageOf(e));
      } finally {
        writing.current.delete(userId);
        setSettled((n) => n + 1);
      }
    },
    [repo, myId, following, ensureLoggedIn],
  );

  return { isFollowing, toggle, error, settled };
}
