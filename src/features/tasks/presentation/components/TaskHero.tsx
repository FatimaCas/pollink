import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { IconButton, Text, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { ProjectTask } from "../../domain/entities/ProjectTask";
import { TaskDeadline } from "../../domain/entities/TaskDeadline";
import { taskStatusLook } from "./taskStatusLook";

// La tarjeta de arriba del progreso de una tarea: estado, título, fecha límite
// (en rojo si venció) y quién la reservó. No decide nada: lo recibe del VM.
export function TaskHero({
  task,
  overdue,
  assignee,
  canEditDeadline,
  savingDeadline,
  onEditDeadline,
  onClearDeadline,
}: {
  task: ProjectTask;
  overdue: boolean;
  // «ti», el nombre de quien la reservó, o `null` si nadie.
  assignee: string | null;
  canEditDeadline: boolean;
  savingDeadline: boolean;
  onEditDeadline: () => void;
  onClearDeadline: () => void;
}) {
  const theme = useTheme();
  const look = taskStatusLook(task.status, theme);
  const muted = { color: theme.colors.onSurfaceVariant };
  const day = task.deadline ? TaskDeadline.formatDay(task.deadline) : "";
  const deadlineColors = overdue
    ? { bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer }
    : { bg: theme.colors.elevation.level3, fg: theme.colors.onSurface };
  return (
      <View style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }, styles.hero]}>
        <View style={[styles.stripe, { backgroundColor: overdue ? theme.colors.error : look.accent }]} />
        <View style={styles.heroBody}>
          <View style={[styles.status, { backgroundColor: look.container }]} testID="taskDetail.status">
            <MaterialCommunityIcons name={look.icon} size={14} color={look.onContainer} />
            <Text variant="labelMedium" style={{ color: look.onContainer }}>
              {look.label}
            </Text>
          </View>
          <Text variant="headlineSmall" style={styles.bold}>
            {task.title}
          </Text>

          {task.deadline || canEditDeadline ? (
            <View style={styles.deadlineRow}>
              <View style={[styles.chip, { backgroundColor: task.deadline ? deadlineColors.bg : theme.colors.elevation.level3 }]}>
                <MaterialCommunityIcons
                  name={overdue ? "alert-outline" : "calendar-outline"}
                  size={16}
                  color={task.deadline ? deadlineColors.fg : theme.colors.onSurfaceVariant}
                />
                <Text
                  variant="labelLarge"
                  style={{ color: task.deadline ? deadlineColors.fg : theme.colors.onSurfaceVariant, fontWeight: overdue ? "700" : undefined }}
                  testID="taskDetail.deadline"
                >
                  {task.deadline ? (overdue ? `Vencida el ${day}` : `Vence el ${day}`) : "Sin fecha límite"}
                </Text>
              </View>
              {canEditDeadline ? (
                <View style={styles.deadlineActions}>
                  <IconButton
                    icon="calendar-edit"
                    size={20}
                    mode="outlined"
                    disabled={savingDeadline}
                    onPress={() => onEditDeadline()}
                    accessibilityLabel={task.deadline ? "Cambiar fecha límite" : "Poner fecha límite"}
                    testID="taskDetail.editDeadline"
                  />
                  {task.deadline ? (
                    <IconButton
                      icon="calendar-remove"
                      size={20}
                      mode="outlined"
                      disabled={savingDeadline}
                      onPress={() => onClearDeadline()}
                      accessibilityLabel="Quitar fecha límite"
                      testID="taskDetail.clearDeadline"
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.metaRow}>
            <MaterialCommunityIcons name={assignee ? "account-check-outline" : "account-question-outline"} size={16} color={theme.colors.onSurfaceVariant} />
            <Text variant="bodySmall" style={muted} testID="taskDetail.assignee">
              {assignee ? `Reservada por ${assignee}` : "Sin responsable todavía"}
            </Text>
          </View>
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  hero: { flexDirection: "row" },
  stripe: { width: 5 },
  heroBody: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  status: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  bold: { fontWeight: "700" },
  deadlineRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: 6 },
  deadlineActions: { flexDirection: "row" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
});
