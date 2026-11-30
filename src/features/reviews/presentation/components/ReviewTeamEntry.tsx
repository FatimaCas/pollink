import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";
import { radius, spacing } from "@/src/theme/tokens";
import { useReviewProgress } from "../hooks/useReviewProgress";

// La entrada a «Reseñar al equipo» en la ficha de un proyecto cerrado, para su
// creador: cuántas reseñas lleva y una barra. No se ve si el proyecto no tuvo
// colaboradores o si no se pudo leer. Quien la monta decide si es el creador y
// si el proyecto está cerrado (`enabled`).
export function ReviewTeamEntry({ projectId, enabled, onPress }: { projectId: string; enabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { progress, reload } = useReviewProgress(projectId, enabled);
  // Al volver de reseñar, la cuenta cambió (al montar ya cargó el hook).
  useRefreshOnFocus(reload);

  if (!enabled || !progress || progress.total === 0) return null;
  const pending = progress.total - progress.reviewed;

  return (
    <TouchableRipple
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Reseñar al equipo"
      borderless
      style={[styles.card, { borderColor: pending > 0 ? theme.colors.primary : theme.colors.outlineVariant, backgroundColor: theme.colors.elevation.level1 }]}
      testID={ReviewTeamEntry.key}
    >
      <View style={styles.content}>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: theme.colors.primary }]}>
            <Icon source="comment-quote-outline" size={20} color={theme.colors.onPrimary} />
          </View>
          <View style={styles.texts}>
            <Text variant="titleSmall" style={styles.bold}>
              Reseñas del equipo
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} testID={`${ReviewTeamEntry.key}.count`}>
              {pending === 0
                ? `Reseñaste a las ${progress.total} personas del equipo.`
                : `${progress.reviewed} de ${progress.total} reseñadas. Aparecen en el historial de cada persona.`}
            </Text>
          </View>
          <Icon source="chevron-right" size={22} color={theme.colors.onSurfaceVariant} />
        </View>
        <View style={styles.bar}>
          <ProgressTrack progress={progress.reviewed / progress.total} />
        </View>
      </View>
    </TouchableRipple>
  );
}

ReviewTeamEntry.key = "reviewTeamEntry";

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  content: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  bar: { flexDirection: "row" },
});
