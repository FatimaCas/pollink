import { useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Button, Icon, Text, useTheme } from "react-native-paper";

import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";
import { ConfirmDialog, ConfirmRequest } from "@/src/core/components/ConfirmDialog";
import { EmptyState } from "@/src/core/components/EmptyState";
import { useFollowToggle } from "@/src/features/follows/presentation/hooks/useFollowToggle";
import { radius, spacing } from "@/src/theme/tokens";
import { ProjectMember } from "../../domain/entities/ProjectMember";
import { MemberCard } from "../components/MemberCard";
import { useProjectMembersViewModel } from "../viewmodels/useProjectMembersViewModel";

// La pestaña «Miembros» de un proyecto: quién está hoy, en tarjetas con su
// carrera, su papel (el creador con corona) y desde cuándo; tocar a alguien
// abre su perfil (B7). «Seguir» / «Siguiendo» usa la
// feature `follows`; un invitado lo ve y, al tocarlo, se le pide iniciar sesión. La barra Miembros · Tareas · Asignaciones es de
// `ProjectWorkspace`, que monta este cuerpo.
export function ProjectMembersTab({ projectId }: { projectId: string }) {
  const theme = useTheme();
  const navigation = useNavigation();
  const vm = useProjectMembersViewModel(projectId);
  // Al volver de un perfil (donde se puede quitar a alguien) la lista pudo
  // cambiar: se relee (la primera vez ya la cargó el view model).
  useRefreshOnFocus(vm.reload);
  const follow = useFollowToggle(vm.members.map((m) => m.userId));

  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const confirm = (title: string, message: string, confirmLabel: string, run: () => Promise<string | null>, after?: () => void) =>
    setConfirming({ title, message, confirmLabel, destructive: true, run, after });

  const errorText = { color: theme.colors.error };
  const muted = { color: theme.colors.onSurfaceVariant };
  const openProfile = useCallback((userId: string) => navigation.navigate("PersonProfile", { userId, projectId }), [navigation, projectId]);
  const askRemove = (member: ProjectMember, name: string) =>
    confirm("Quitar del proyecto", `${name} saldrá del proyecto y sus tareas sin terminar quedarán libres.`, "Quitar", () => vm.remove(member));

  if (vm.loading) return <ActivityIndicator style={styles.center} testID="members.loading" />;

  if (vm.error && vm.members.length === 0) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar los miembros"
        message={vm.error}
        action={<Button textColor={theme.colors.onSurface} onPress={vm.reload}>Reintentar</Button>}
      />
    );
  }

  const owners = vm.members.filter((m) => m.role === "owner").length;
  const collaborators = vm.members.length - owners;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={vm.members}
        keyExtractor={(member) => member.userId}
        contentContainerStyle={styles.list}
        refreshing={vm.refreshing}
        onRefresh={vm.reload}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <View style={[styles.headerIcon, { backgroundColor: theme.colors.primary }]}>
                <Icon source="account-group-outline" size={22} color={theme.colors.onPrimary} />
              </View>
              <View style={styles.flex}>
                <Text variant="titleMedium" style={styles.bold} testID="members.count">
                  {vm.members.length === 1 ? "1 miembro" : `${vm.members.length} miembros`}
                </Text>
                {vm.members.length > 0 ? (
                  <Text variant="bodySmall" style={muted}>
                    {[owners === 1 ? "1 creador" : owners > 1 ? `${owners} creadores` : null, collaborators === 1 ? "1 colaborador" : collaborators > 1 ? `${collaborators} colaboradores` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                ) : null}
              </View>
            </View>
            {follow.error ? (
              <Text variant="bodySmall" style={errorText} testID="members.followError">
                {follow.error}
              </Text>
            ) : null}
          </View>
        }
        ListFooterComponent={
          vm.canLeave ? (
            <Button
              mode="outlined"
              icon="exit-run"
              textColor={theme.colors.error}
              style={[styles.leave, { borderColor: theme.colors.error }]}
              testID="members.leave"
              onPress={() =>
                confirm(
                  "Salir del proyecto",
                  "Tus tareas sin terminar quedarán libres. Las terminadas se conservan a tu nombre.",
                  "Salir",
                  vm.leave,
                  () => navigation.goBack(),
                )
              }
            >
              Salir del proyecto
            </Button>
          ) : null
        }
        ListEmptyComponent={<EmptyState icon="account-group-outline" title="Aún no hay miembros en este proyecto." />}
        renderItem={({ item }) => (
          <MemberCard
            member={item}
            name={vm.nameOf(item)}
            career={vm.careerOf(item)}
            photo={vm.photoOf(item)}
            isMe={item.userId === vm.userId}
            following={follow.isFollowing(item.userId)}
            canRemove={vm.canRemove(item)}
            onOpen={openProfile}
            onToggleFollow={follow.toggle}
            onRemove={askRemove}
          />
        )}
      />
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} testID="members.confirm" />
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xl },
  list: { padding: spacing.gutter, paddingBottom: spacing.xl, flexGrow: 1 },
  header: { marginBottom: spacing.lg, gap: spacing.sm },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  headerIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  bold: { fontWeight: "700" },
  separator: { height: spacing.sm },
  leave: { marginTop: spacing.xl },
});
