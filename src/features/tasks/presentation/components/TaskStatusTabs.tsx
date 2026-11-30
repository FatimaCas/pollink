import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { TaskStatus } from "../../domain/entities/TaskStatus";
import { taskStatusLook } from "./taskStatusLook";

const ORDER: TaskStatus[] = ["todo", "doing", "done"];
const PLURALS: Record<TaskStatus, string> = { todo: "Pendientes", doing: "En progreso", done: "Terminadas" };

// Las tres columnas del tablero como fichas con su cuenta: una se toca para
// verla. No es otra barra amarilla: la de Miembros · Tareas · Asignaciones ya
// está encima y dos iguales seguidas no se distinguen.
export function TaskStatusTabs({
  counts,
  selected,
  onSelect,
  testID = "taskStatusTabs",
}: {
  counts: Record<TaskStatus, number>;
  selected: TaskStatus;
  onSelect: (status: TaskStatus) => void;
  // Cada ficha es `<testID>.<estado>`.
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessibilityRole="tablist" testID={testID}>
      {ORDER.map((status) => {
        const look = taskStatusLook(status, theme);
        const active = status === selected;
        return (
          <TouchableRipple
            key={status}
            onPress={() => onSelect(status)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${PLURALS[status]}: ${counts[status]}`}
            borderless
            style={[
              styles.tile,
              {
                backgroundColor: active ? theme.colors.elevation.level2 : "transparent",
                borderColor: active ? look.accent : theme.colors.outlineVariant,
              },
            ]}
            testID={`${testID}.${status}`}
          >
            <View style={styles.content}>
              <View style={styles.top}>
                <Icon source={look.icon} size={16} color={status === "doing" ? theme.colors.onSurface : look.accent} />
                <Text variant="titleLarge" style={styles.count}>
                  {counts[status]}
                </Text>
              </View>
              <Text variant="labelMedium" numberOfLines={1} style={{ color: active ? theme.colors.onSurface : theme.colors.onSurfaceVariant }}>
                {PLURALS[status]}
              </Text>
              <View style={[styles.underline, { backgroundColor: active ? look.accent : "transparent" }]} />
            </View>
          </TouchableRipple>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  tile: { flex: 1, borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: 2 },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  count: { fontWeight: "700" },
  underline: { height: 3, borderRadius: 2, marginTop: spacing.xs, marginBottom: spacing.xs },
});
