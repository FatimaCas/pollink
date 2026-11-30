import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, Icon, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/core/components/EmptyState";
import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import type { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { TeamReviewCard } from "../components/TeamReviewCard";
import { useTeamReviewsViewModel } from "../viewmodels/useTeamReviewsViewModel";

// «Reseñar al equipo»: el creador de un proyecto cerrado deja una reseña sobre
// el trabajo de cada persona que estuvo en él. Se ve en el historial de
// colaboración de esa persona. Es opcional y se puede editar después.
export default function ReviewTeamScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "ReviewTeam">>();
  const vm = useTeamReviewsViewModel(params.projectId);

  if (vm.loading && !vm.project) return <ActivityIndicator style={styles.center} testID={ReviewTeamScreen.loadingKey} />;

  if (vm.error || !vm.project) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar el equipo"
        message={vm.error ?? "El proyecto ya no existe."}
        action={
          <Button mode="contained" onPress={vm.reload} testID={ReviewTeamScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  if (vm.blocked) return <EmptyState icon="lock-outline" title="Todavía no se puede reseñar" message={vm.blocked} />;

  const muted = { color: theme.colors.onSurfaceVariant };
  const busy = vm.rows.some((r) => r.saving);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        testID={ReviewTeamScreen.scrollKey}
      >
        <View style={styles.intro}>
          <Text variant="labelLarge" style={muted} numberOfLines={1}>
            {vm.project.title}
          </Text>
          <Text variant="headlineSmall" style={styles.bold} testID={ReviewTeamScreen.progressKey}>
            {vm.total === 0 ? "Nadie a quien reseñar" : `${vm.reviewed} de ${vm.total} reseñadas`}
          </Text>
          {vm.total > 0 ? (
            <View style={styles.bar}>
              <ProgressTrack progress={vm.reviewed / vm.total} height={8} />
            </View>
          ) : null}
        </View>

        <View style={[styles.notice, { backgroundColor: theme.colors.elevation.level3 }]}>
          <Icon source="eye-outline" size={18} color={theme.colors.onSurfaceVariant} />
          <Text variant="bodySmall" style={[styles.flex, muted]}>
            Cada reseña aparece en el historial de colaboración de esa persona, firmada por ti. La verá quien revise sus
            solicitudes a otros proyectos: sé concreto y justo.
          </Text>
        </View>

        {vm.total === 0 ? (
          <EmptyState icon="account-group-outline" title="El proyecto no tuvo colaboradores" message="Solo se reseña a quienes participaron." />
        ) : (
          vm.rows.map((row) => (
            <TeamReviewCard
              key={row.userId}
              row={row}
              disabled={busy}
              onChange={(text) => vm.setDraft(row.userId, text)}
              onSave={() => vm.save(row.userId)}
              onEdit={() => vm.startEditing(row.userId)}
              onCancel={() => vm.cancelEditing(row.userId)}
              testID={`reviewTeam.${row.userId}`}
            />
          ))
        )}

        <Button mode="outlined" textColor={theme.colors.onSurface} onPress={() => navigation.goBack()} testID={ReviewTeamScreen.doneKey}>
          {vm.reviewed === vm.total ? "Listo" : "Terminar más tarde"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

ReviewTeamScreen.loadingKey = "reviewTeam.loading";
ReviewTeamScreen.retryKey = "reviewTeam.retry";
ReviewTeamScreen.scrollKey = "reviewTeam.scroll";
ReviewTeamScreen.progressKey = "reviewTeam.progress";
ReviewTeamScreen.doneKey = "reviewTeam.done";

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { marginTop: spacing.xl },
  content: { padding: spacing.gutter, gap: spacing.md },
  intro: { gap: spacing.xs },
  bold: { fontWeight: "700" },
  bar: { flexDirection: "row", marginTop: spacing.xs },
  notice: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
});
