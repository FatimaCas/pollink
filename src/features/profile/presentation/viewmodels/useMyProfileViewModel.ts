import { useCallback, useEffect, useState } from "react";
import { useScopedState } from "@/src/core/hooks/useScopedState";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { academicInfo, isProfileComplete, UserProfile } from "../../domain/entities/UserProfile";
import { ProfileRepository } from "../../domain/repositories/ProfileRepository";

// La pestaña Perfil (B2): el perfil de la sesión. Al entrar garantiza que la
// persona tenga fila en `profile` (así quien la revise después la encuentra) y
// luego la lee. Sin cuenta (sin sesión o invitado) no hay nada que leer: la
// pantalla muestra el aviso para crear una.
export function useMyProfileViewModel() {
  const repo = useInject<ProfileRepository>(TOKENS.ProfileRepo);
  const { user, hasAccount, isGuest, ensureLoggedIn } = useSession();
  const userId = hasAccount ? (user?.userId ?? null) : null;
  const name = user?.name ?? "";

  // Todo lo leído pertenece a una cuenta: si la sesión cambia con la pestaña
  // ya montada (invitado → cuenta, o de una cuenta a otra), vuelve a «cargando»
  // en vez de enseñar el perfil anterior o un error que no es.
  const [state, setState] = useScopedState<{ profile: UserProfile | null; loading: boolean; error: string | null }>(userId, {
    profile: null,
    loading: true,
    error: null,
  });
  const { profile, loading, error } = state;

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    setVersion((v) => v + 1);
  }, [setState]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        await repo.ensureMyProfile(name);
        const mine = await repo.getMyProfile();
        if (cancelled) return;
        setState((s) => ({ ...s, profile: mine, error: null }));
      } catch (e) {
        if (!cancelled) setState((s) => ({ ...s, error: messageOf(e) }));
      } finally {
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, userId, name, version, setState]);

  const needsAccount = userId === null;
  // Lo leído con otra cuenta no se muestra a quien ya no la tiene.
  const shown = needsAccount ? null : profile;
  return {
    needsAccount,
    isGuest,
    // Nombre de la sesión: respaldo si la fila de perfil no trae el suyo.
    sessionName: name,
    profile: shown,
    loading: needsAccount ? false : loading,
    error: needsAccount ? null : error,
    // «Completa tu perfil»: falta la carrera o alguna habilidad.
    incomplete: shown !== null && !isProfileComplete(shown),
    academicInfo: shown ? academicInfo(shown) : "",
    reload,
    signIn: ensureLoggedIn,
  };
}
