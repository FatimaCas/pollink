import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps } from "react";
import { MD3Theme } from "react-native-paper";

import { TASK_STATUS_LABELS, TaskStatus } from "../../domain/entities/TaskStatus";

// Cómo se ve cada estado de una tarea, igual en todas las pantallas de tareas:
// `accent` para la franja de la tarjeta, los puntos y las barras; `container` y
// `onContainer` para las etiquetas.
export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export type TaskStatusLook = {
  label: string;
  icon: IconName;
  accent: string;
  container: string;
  onContainer: string;
};

export function taskStatusLook(status: TaskStatus, theme: MD3Theme): TaskStatusLook {
  const label = TASK_STATUS_LABELS[status];
  switch (status) {
    case "todo":
      return { label, icon: "circle-outline", accent: theme.colors.outline, container: theme.colors.surfaceVariant, onContainer: theme.colors.onSurface };
    case "doing":
      return { label, icon: "progress-clock", accent: theme.colors.primary, container: theme.colors.primaryContainer, onContainer: theme.colors.onPrimaryContainer };
    case "done":
      return { label, icon: "check-circle", accent: theme.colors.onSurface, container: theme.colors.secondary, onContainer: theme.colors.onSecondary };
  }
}
