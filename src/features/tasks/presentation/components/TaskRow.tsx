import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { systemClock } from "@/src/core/utils/clock";
import { radius, spacing } from "@/src/theme/tokens";
import { isOverdueAt, ProjectTask } from "../../domain/entities/ProjectTask";
import { TaskDeadline } from "../../domain/entities/TaskDeadline";
import { taskStatusLook } from "./taskStatusLook";

// Una tarea en una lista compacta (Asignaciones, elegir qué asignar): el icono
// de su estado, el título y, si tiene, la fecha límite. Con `onPress` se toca
// entera (`<testID>.press`).
export function TaskRow({
  task,
  onPress,
  trailingIcon = "chevron-right",
  now = systemClock,
  testID,
}: {
  task: ProjectTask;
  onPress?: () => void;
  trailingIcon?: string;
  now?: () => Date;
  testID: string;
}) {
  const theme = useTheme();
  const look = taskStatusLook(task.status, theme);
  const overdue = isOverdueAt(task, now());
  const muted = theme.colors.onSurfaceVariant;

  const content = (
    <View style={styles.row}>
      <Icon source={look.icon} size={18} color={task.status === "doing" ? theme.colors.onSurface : look.accent} />
      <View style={styles.texts}>
        <Text variant="bodyLarge" numberOfLines={2} style={task.status === "done" ? { color: muted } : undefined}>
          {task.title}
        </Text>
        {task.deadline ? (
          <Text variant="labelSmall" style={{ color: overdue ? theme.colors.error : muted }}>
            {overdue ? "Vencida el " : "Vence el "}
            {TaskDeadline.formatDay(task.deadline)}
          </Text>
        ) : null}
      </View>
      {onPress ? <Icon source={trailingIcon} size={18} color={muted} /> : null}
    </View>
  );

  return (
    <View style={[styles.box, { backgroundColor: theme.colors.background, borderColor: theme.colors.outlineVariant }]} testID={testID}>
      {onPress ? (
        <TouchableRipple onPress={onPress} accessibilityRole="button" accessibilityLabel={task.title} testID={`${testID}.press`}>
          {content}
        </TouchableRipple>
      ) : (
        content
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.sm + 3, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2 },
  texts: { flex: 1, gap: 2 },
});
