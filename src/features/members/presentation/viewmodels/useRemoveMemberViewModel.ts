import { useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { ProjectMember } from "../../domain/entities/ProjectMember";
import { MembersRepository } from "../../domain/repositories/MembersRepository";
import { useMemberActions } from "./useMemberActions";

// «Quitar del proyecto» desde el perfil de un miembro: solo lee quién está hoy
// (nada de perfiles ni directorio) y expone la regla y la acción.
export function useRemoveMemberViewModel(projectId: string, memberId: string) {
  const repo = useInject<MembersRepository>(TOKENS.MembersRepo);
  const [members, setMembers] = useState<ProjectMember[]>([]);

  useEffect(() => {
    let cancelled = false;
    repo
      .activeMembers(projectId)
      .then((loaded) => {
        if (!cancelled) setMembers(loaded);
      })
      .catch(() => undefined); // sin la lista, simplemente no se ofrece el botón
    return () => {
      cancelled = true;
    };
  }, [repo, projectId]);

  const actions = useMemberActions(projectId, members);
  const member = members.find((m) => m.userId === memberId) ?? null;
  return { member, canRemove: !!member && actions.canRemove(member), remove: actions.remove };
}
