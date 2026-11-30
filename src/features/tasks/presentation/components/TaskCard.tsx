import React from "react";
import { StyleSheet, View } from "react-native";
import { Avatar, Button, Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import { systemClock } from "@/src/core/utils/clock";
import { initialsOf } from "@/src/core/utils/formatters";
import { usePersonName } from "@/src/features/profile/presentation/hooks/usePersonName";
import { radius, spacing } from "@/src/theme/tokens";
import { checklistProgress, isDone, isOverdueAt, ProjectTask } from "../../domain/entities/ProjectTask";
import { TaskDeadline } from "../../domain/entities/TaskDeadline";
import { taskStatusLook } from "./taskStatusLook";

// Una tarea en el tablero: una franja del color de su estado a la izquierda,
// título y un renglón de la descripción, el avance del checklist, la fecha
// límite como etiqueta («Vence el…»; «Vencida el…» en rojo) y quién la reservó.
// Si está libre, «Reservar tarea». El nombre viene del directorio de B («ti» si
// es uno mismo; «Otra persona» mientras llega).
export function TaskCard({
  task,
  currentUserId,
  busy,
  onOpen,
  onReserve,
  now = systemClock,
  testID = `taskCard.${task.id}`,
}: {
  task: ProjectTask;
  currentUserId: string | null;
  busy?: boolean;
  onOpen: () => void;
  onReserve: () => void;
  now?: () => Date;
  testID?: string;
}) {
  const theme = useTheme();
  const look = taskStatusLook(task.status, theme);
  const overdue = isOverdueAt(task, now());
  const day = task.deadline ? TaskDeadline.formatDay(task.deadline) : "";
  const assigneeName = usePersonName(task.assigneeId ?? "");
  const mine = task.assigneeId === currentUserId;
  const shownAssignee = mine ? "ti" : assigneeName;
  const doneCount = task.subtasks.filter((s) => s.done).length;
  const muted = theme.colors.onSurfaceVariant;

  const deadlineColors = overdue
    ? { bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer }
    : { bg: theme.colors.elevation.level3, fg: theme.colors.onSurface };

  return (
    <View
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}
      testID={testID}
    >
      <View style={[styles.stripe, { backgroundColor: overdue ? theme.colors.error : look.accent }]} />
      <View style={styles.main}>
        <TouchableRipple onPress={onOpen} accessibilityRole="button" accessibilityLabel={task.title} style={styles.body}>
          <View style={styles.content}>
            <View style={styles.titleRow}>
              <Text variant="titleMedium" numberOfLines={2} style={styles.title}>
                {task.title}
              </Text>
              <Icon source="chevron-right" size={20} color={muted} />
            </View>
            {task.description ? (
              <Text variant="bodySmall" numberOfLines={1} style={{ color: muted }}>
                {task.description}
              </Text>
            ) : null}

            {task.subtasks.length > 0 ? (
              <View style={styles.progressRow}>
                <ProgressTrack progress={checklistProgress(task)} color={isDone(task) ? theme.colors.onSurface : theme.colors.primary} testID={`${testID}.progress`} />
                <Text variant="labelSmall" style={{ color: muted }}>
                  {doneCount}/{task.subtasks.length}
                </Text>
              </View>
            ) : null}

            {task.deadline || task.assigneeId ? (
              <View style={styles.meta}>
                {task.deadline ? (
                  <View style={[styles.chip, { backgroundColor: deadlineColors.bg }]} testID={`${testID}.deadline`}>
                    <Icon source={overdue ? "alert-outline" : "calendar-outline"} size={14} color={deadlineColors.fg} />
                    <Text variant="labelSmall" style={{ color: deadlineColors.fg, fontWeight: overdue ? "700" : undefined }}>
                      {overdue ? `Vencida el ${day}` : isDone(task) ? `Límite: ${day}` : `Vence el ${day}`}
                    </Text>
                  </View>
                ) : null}
                {task.assigneeId ? (
                  <View style={styles.assignee}>
                    <Avatar.Text
                      size={20}
                      label={initialsOf(mine ? "Tú" : assigneeName)}
                      color={theme.colors.onPrimary}
                      style={{ backgroundColor: theme.colors.primary }}
                      labelStyle={styles.avatarLabel}
                    />
                    <Text variant="labelSmall" style={{ color: muted }} numberOfLines={1}>
                      Reservada por {shownAssignee}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </TouchableRipple>

        {task.status === "todo" ? (
          <View style={[styles.footer, { borderTopColor: theme.colors.outlineVariant }]}>
            <Text variant="labelMedium" style={{ color: muted }}>
              {task.assigneeId ? "Lista para empezar" : "Sin responsable"}
            </Text>
            <Button
              mode="contained"
              compact
              icon="hand-back-right-outline"
              onPress={onReserve}
              disabled={busy}
              loading={busy}
              testID={`${testID}.reserve`}
            >
              Reservar tarea
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  stripe: { width: 5 },
  main: { flex: 1 },
  body: { padding: spacing.md },
  content: { gap: spacing.sm },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  title: { flex: 1, fontWeight: "700" },
  progressRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  assignee: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  avatarLabel: { fontSize: 9, lineHeight: 20 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
