import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { DiscoverProject } from "../../domain/entities/DiscoverProject";
import { DiscoverRepository } from "../../domain/repositories/DiscoverRepository";
import { SavedIdsStore } from "./SavedIdsStore";

// Uno por repositorio: así hay uno solo en toda la app y, en las pruebas, cada
// contenedor con sus falsos tiene el suyo.
const stores = new WeakMap<DiscoverRepository, SavedIdsStore>();

// El almacén compartido de guardados, ligado a la persona de la sesión.
export function useSavedStore(): SavedIdsStore {
  const repo = useInject<DiscoverRepository>(TOKENS.DiscoverRepo);
  const userId = useSession().user?.userId ?? null;
  const store = useMemo(() => {
    let existing = stores.get(repo);
    if (!existing) stores.set(repo, (existing = new SavedIdsStore(repo)));
    return existing;
  }, [repo]);
  useEffect(() => {
    store.bind(userId);
  }, [store, userId]);
  return store;
}

// El marcador de las tarjetas (Descubrir y Explorar): qué proyectos guardó la
// persona y el cambio optimista al tocarlo, que se deshace si falla. Comparte
// los guardados con las demás pantallas.
export function useSavedToggle() {
  const repo = useInject<DiscoverRepository>(TOKENS.DiscoverRepo);
  const session = useSession();
  const snackbar = useSnackbar();
  const store = useSavedStore();
  const userId = session.user?.userId ?? null;
  const savedIds = useSyncExternalStore(
    store.subscribe,
    () => store.idsFor(userId),
    () => store.idsFor(userId),
  );

  // Guardar no pide cuenta: a quien no tiene sesión se le abre una de invitado.
  const toggleSaved = useCallback(
    async (project: DiscoverProject) => {
      if (!(await session.ensureWritableSession())) return;
      const me = session.currentUser()?.userId;
      if (!me) return;
      // Si la sesión de invitado acaba de abrirse, el almacén se liga ya.
      store.bind(me);
      // Se mira el estado de ahora, no el del render en que se tocó.
      const wasSaved = store.idsFor(me).has(project.id);
      store.set(project.id, !wasSaved);
      try {
        if (wasSaved) await repo.unsave({ userId: me, projectId: project.id });
        else await repo.save({ userId: me, projectId: project.id });
      } catch (e) {
        store.set(project.id, wasSaved);
        snackbar(messageOf(e), { error: true });
      }
    },
    [repo, session, store, snackbar],
  );

  return { savedIds, toggleSaved };
}
