import { useCallback, useEffect, useRef, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import { MembersRepository } from "@/src/features/members/domain/repositories/MembersRepository";
import { UserProfile } from "@/src/features/profile/domain/entities/UserProfile";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { isPending, JoinRequest } from "../../domain/entities/JoinRequest";
import { JoinRequestRepository } from "../../domain/repositories/JoinRequestRepository";

// Una solicitud, el perfil de quien la hizo y la decisión: el perfil del
// aplicante y la pantalla de resultado la leen por id. Aceptar cruza dos
// features, así que el view model orquesta (un repositorio nunca llama a otro):
// comprueba que se puede, agrega al miembro, marca la solicitud y cancela lo
// demás que la persona tenía abierto.
export function useApplicantViewModel(requestId: string) {
  const requests = useInject<JoinRequestRepository>(TOKENS.JoinRequestRepo);
  const members = useInject<MembersRepository>(TOKENS.MembersRepo);
  const invitations = useInject<InvitationRepository>(TOKENS.InvitationRepo);
  const profiles = useInject<ProfileRepository>(TOKENS.ProfileRepo);
  const projects = useInject<ProjectRepository>(TOKENS.ProjectRepo);
  const session = useSession();

  const [request, setRequest] = useState<JoinRequest | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projectTitle, setProjectTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // `busy` llega con el render siguiente: un segundo toque antes de eso pasaría.
  const deciding = useRef(false);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await requests.requestById(requestId);
        if (cancelled) return;
        setRequest(loaded);
        if (!loaded) {
          setError("No se encontró la solicitud.");
          return;
        }
        // El título del proyecto es un adorno: si falla, no se muestra.
        projects
          .getProject(loaded.projectId)
          .then((p) => {
            if (!cancelled) setProjectTitle(p?.title ?? null);
          })
          .catch(() => undefined);
        const found = await profiles.getProfileOf(loaded.userId);
        if (cancelled) return;
        setProfile(found);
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
  }, [requests, profiles, projects, requestId, version]);

  const userId = session.currentUser()?.userId ?? null;
  const name = request && request.userId === userId ? "Tú" : profile?.name || "Aplicante";

  // `true` si quedó resuelta; si no, `error` dice por qué.
  const decide = useCallback(
    async (accepted: boolean) => {
      const me = session.currentUser();
      if (!request || !me || !isPending(request) || deciding.current) return false;
      deciding.current = true;
      setBusy(true);
      setError(null);
      try {
        if (accepted) {
          await requests.ensureAcceptable(request.id, me.userId);
          // Idempotente: si lo que sigue falla y se reintenta, no duplica al miembro.
          await members.addMember({ projectId: request.projectId, userId: request.userId });
        }
        const decided = await requests.decide({ requestId: request.id, accepted, reviewerId: me.userId });
        setRequest(decided);
        if (accepted) {
          // Ya es miembro: lo demás que tuviera abierto hacia el proyecto sobra
          // (otras solicitudes y las invitaciones pendientes). Si falla no
          // importa: la solicitud ya está resuelta.
          const { projectId, userId } = request;
          await Promise.all([
            requests.cancelPending({ projectId, userId, cancelledBy: me.userId }).catch(() => 0),
            invitations.cancelPending({ projectId, userId }).catch(() => 0),
          ]);
        }
        return true;
      } catch (e) {
        setError(messageOf(e));
        return false;
      } finally {
        deciding.current = false;
        setBusy(false);
      }
    },
    [request, session, requests, members, invitations],
  );

  return { request, profile, projectTitle, name, loading, error, busy, reload, decide };
}
