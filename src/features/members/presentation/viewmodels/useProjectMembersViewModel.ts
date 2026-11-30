import { useCallback, useEffect, useState } from "react";

import { useReloadable } from "@/src/core/hooks/useReloadable";
import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { messageOf } from "@/src/core/utils/formatters";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { ProjectMember } from "../../domain/entities/ProjectMember";
import { MembersRepository } from "../../domain/repositories/MembersRepository";
import { usePeople } from "../hooks/usePeopleNames";
import { useMemberActions } from "./useMemberActions";

// Estado de la pestaña Miembros: quienes están hoy en el proyecto (el creador
// primero). Los nombres vienen del directorio de B; uno mismo es «Tú» y, mientras
// llega un nombre, «Otra persona».
export function useProjectMembersViewModel(projectId: string) {
  const repo = useInject<MembersRepository>(TOKENS.MembersRepo);
  const profiles = useInject<ProfileRepository>(TOKENS.ProfileRepo);

  const [members, setMembers] = useState<ProjectMember[]>([]);
  // Carrera por `userId`. Si un perfil no carga, esa persona queda sin carrera.
  const [careers, setCareers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { version, reload, refreshing, settled } = useReloadable();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await repo.activeMembers(projectId);
        if (cancelled) return;
        setMembers(loaded);
        setError(null);
        const results = await Promise.allSettled(loaded.map((m) => profiles.getProfileOf(m.userId)));
        if (cancelled) return;
        const found: Record<string, string> = {};
        results.forEach((r, i) => {
          const program = r.status === "fulfilled" ? r.value.career.program.trim() : "";
          if (program) found[loaded[i].userId] = program;
        });
        setCareers(found);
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
  }, [repo, profiles, projectId, version, settled]);

  const actions = useMemberActions(projectId, members);
  const { userId, remove: removeMember } = actions;
  const remove = useCallback(
    async (member: ProjectMember): Promise<string | null> => {
      const failure = await removeMember(member);
      if (!failure) setMembers((current) => current.filter((m) => m.userId !== member.userId));
      return failure;
    },
    [removeMember],
  );

  const { nameOf: nameFromDirectory, photoOf } = usePeople(members.map((m) => m.userId));
  // Dependen del directorio, que repinta al llegar un nombre: no se memoizan.
  const nameOf = (member: ProjectMember) =>
    member.userId === userId ? "Tú" : (nameFromDirectory(member.userId) ?? "Otra persona");
  const careerOf = (member: ProjectMember): string | null => careers[member.userId] ?? null;
  const photoOfMember = (member: ProjectMember) => photoOf(member.userId);

  return {
    members,
    loading,
    refreshing,
    error,
    reload,
    userId,
    nameOf,
    photoOf: photoOfMember,
    careerOf,
    canLeave: actions.canLeave,
    canRemove: actions.canRemove,
    leave: actions.leave,
    remove,
  };
}
