import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Avatar, Button, Icon, IconButton, Text, TouchableRipple, useTheme } from "react-native-paper";

import { ConfirmDialog, ConfirmRequest } from "@/src/core/components/ConfirmDialog";
import { EmptyState } from "@/src/core/components/EmptyState";
import { useFollowToggle } from "@/src/features/follows/presentation/hooks/useFollowToggle";
import { Formatters, initialsOf } from "@/src/core/utils/formatters";
import { radius, spacing } from "@/src/theme/tokens";
import { MEMBER_ROLE_LABELS } from "../../domain/entities/MemberStay";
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
  const firstFocus = useRef(true);
  const { reload } = vm;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false;
      else reload();
    }, [reload]),
  );
  const follow = useFollowToggle(vm.members.map((m) => m.userId));

  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const confirm = (title: string, message: string, confirmLabel: string, run: () => Promise<string | null>, after?: () => void) =>
    setConfirming({ title, message, confirmLabel, destructive: true, run, after });

  const muted = { color: theme.colors.onSurfaceVariant };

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
        refreshing={false}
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
              <Text variant="bodySmall" style={{ color: theme.colors.error }} testID="members.followError">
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
        renderItem={({ item }) => {
          const name = vm.nameOf(item);
          const career = vm.careerOf(item);
          const owner = item.role === "owner";
          const isMe = item.userId === vm.userId;
          const testID = `members.row.${item.userId}`;
          return (
            <TouchableRipple
              onPress={() => navigation.navigate("PersonProfile", { userId: item.userId, projectId })}
              accessibilityRole="button"
              accessibilityLabel={name}
              borderless
              style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}
              testID={testID}
            >
              <View style={styles.cardContent}>
                <Avatar.Text
                  size={48}
                  label={initialsOf(name)}
                  color={theme.colors.onPrimary}
                  style={{ backgroundColor: theme.colors.primary }}
                />
                <View style={styles.identity}>
                  <Text variant="titleMedium" style={styles.bold} numberOfLines={1} testID={`${testID}.name`}>
                    {name}
                  </Text>
                  {career ? (
                    <Text variant="bodySmall" style={muted} numberOfLines={1} testID={`${testID}.career`}>
                      {career}
                    </Text>
                  ) : null}
                  <View style={styles.metaRow}>
                    <View
                      style={[styles.role, { backgroundColor: owner ? theme.colors.secondary : theme.colors.surfaceVariant }]}
                      testID={`${testID}.role`}
                    >
                      <Icon source={owner ? "crown-outline" : "account-outline"} size={12} color={owner ? theme.colors.onSecondary : theme.colors.onSurface} />
                      <Text variant="labelSmall" style={{ color: owner ? theme.colors.onSecondary : theme.colors.onSurface }}>
                        {MEMBER_ROLE_LABELS[item.role]}
                      </Text>
                    </View>
                    {item.joinedAt ? (
                      <Text variant="labelSmall" style={muted} testID={`${testID}.since`}>
                        desde {Formatters.date(item.joinedAt)}
                      </Text>
                    ) : null}
                  </View>
                </View>
                {isMe ? null : (
                  <View style={styles.actions}>
                    <Button
                      mode={follow.isFollowing(item.userId) ? "outlined" : "contained-tonal"}
                      compact
                      labelStyle={styles.followLabel}
                      testID={`members.follow.${item.userId}`}
                      onPress={() => follow.toggle(item.userId)}
                    >
                      {follow.isFollowing(item.userId) ? "Siguiendo" : "Seguir"}
                    </Button>
                    {vm.canRemove(item) ? (
                      <IconButton
                        icon="account-remove-outline"
                        size={20}
                        iconColor={theme.colors.error}
                        style={styles.removeIcon}
                        accessibilityLabel="Quitar del proyecto"
                        testID={`members.remove.${item.userId}`}
                        onPress={() =>
                          confirm(
                            "Quitar del proyecto",
                            `${name} saldrá del proyecto y sus tareas sin terminar quedarán libres.`,
                            "Quitar",
                            () => vm.remove(item),
                          )
                        }
                      />
                    ) : null}
                  </View>
                )}
              </View>
            </TouchableRipple>
          );
        }}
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
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  cardContent: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md },
  identity: { flex: 1, gap: 2 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  role: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  actions: { alignItems: "center", gap: 2 },
  removeIcon: { margin: 0 },
  followLabel: { marginHorizontal: 10 },
  leave: { marginTop: spacing.xl },
});
