import { useNavigation } from "@react-navigation/native";
import React, { useState } from "react";
import { Button, useTheme } from "react-native-paper";

import { ConfirmDialog, ConfirmRequest } from "@/src/core/components/ConfirmDialog";
import { useProjectMembersViewModel } from "../viewmodels/useProjectMembersViewModel";

// «Quitar del proyecto» desde el perfil de un miembro (B7). Solo lo ve el
// creador y solo sobre otro miembro: la regla es `canRemove` de Miembros.
export function RemoveMemberAction({ projectId, userId }: { projectId: string; userId: string }) {
  const vm = useProjectMembersViewModel(projectId);
  const navigation = useNavigation();
  const theme = useTheme();
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const member = vm.members.find((m) => m.userId === userId);
  if (!member || !vm.canRemove(member)) return null;

  return (
    <>
      <Button
        compact
        icon="account-remove-outline"
        textColor={theme.colors.error}
        testID={RemoveMemberAction.key}
        onPress={() =>
          setConfirming({
            title: "Quitar del proyecto",
            message: "Saldrá del proyecto y sus tareas sin terminar quedarán libres.",
            confirmLabel: "Quitar",
            destructive: true,
            run: () => vm.remove(member),
            after: () => navigation.goBack(),
          })
        }
      >
        Quitar del proyecto
      </Button>
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} testID={`${RemoveMemberAction.key}.confirm`} />
    </>
  );
}

RemoveMemberAction.key = "personProfile.remove";
