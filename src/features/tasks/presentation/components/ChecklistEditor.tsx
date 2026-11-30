import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Checkbox, IconButton, Text, TextInput, useTheme } from "react-native-paper";

import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import { radius, spacing } from "@/src/theme/tokens";
import { Subtask } from "../../domain/entities/Subtask";

// El checklist de una tarea con su avance. Edita el borrador que le pasa el VM:
// quien puede trabajar marca, quita y agrega subtareas; el resto solo ve.
export function ChecklistEditor({
  subtasks,
  progress,
  canWork,
  onToggle,
  onRemove,
  onAdd,
}: {
  subtasks: Subtask[];
  // 0–1 del borrador (lo que se ve marcado), no de lo ya guardado.
  progress: number;
  canWork: boolean;
  onToggle: (index: number) => void;
  onRemove: (index: number) => void;
  onAdd: (title: string) => void;
}) {
  const theme = useTheme();
  const [newItem, setNewItem] = useState("");
  const muted = { color: theme.colors.onSurfaceVariant };
  const doneCount = subtasks.filter((s) => s.done).length;
  const add = () => {
    onAdd(newItem);
    setNewItem("");
  };
  return (
      <View style={[styles.card, styles.section, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}>
          <View style={styles.checklistHeader}>
            <Text variant="titleSmall" style={[styles.bold, styles.flex]}>
              Checklist de progreso
            </Text>
            {subtasks.length > 0 ? (
              <Text variant="labelLarge" style={muted} testID="taskDetail.progress">
                {doneCount} de {subtasks.length}
              </Text>
            ) : null}
          </View>
          {subtasks.length > 0 ? (
            <View style={styles.progressRow}>
              <ProgressTrack progress={progress} height={8} />
            </View>
          ) : (
            <Text variant="bodySmall" style={muted}>
              Aún no hay subtareas.{canWork ? " Divide la tarea en pasos para ver su avance." : ""}
            </Text>
          )}
          <View style={styles.items}>
            {subtasks.map((item, index) => (
              <View
                key={`${index}-${item.title}`}
                style={[styles.itemRow, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.background }]}
              >
                <Checkbox.Android
                  status={item.done ? "checked" : "unchecked"}
                  color={theme.colors.onSurface}
                  disabled={!canWork}
                  onPress={() => onToggle(index)}
                  testID={`taskDetail.item.${index}`}
                />
                <Text
                  variant="bodyLarge"
                  style={[styles.itemTitle, item.done && { textDecorationLine: "line-through", color: theme.colors.onSurfaceVariant }]}
                >
                  {item.title}
                </Text>
                {canWork ? (
                  <IconButton icon="close" size={18} onPress={() => onRemove(index)} accessibilityLabel="Quitar" />
                ) : null}
              </View>
            ))}
          </View>
          {canWork ? (
            <View style={styles.addRow}>
              <TextInput
                mode="outlined"
                dense
                placeholder="Escribe una subtarea"
                value={newItem}
                onChangeText={setNewItem}
                onSubmitEditing={add}
                style={[styles.itemTitle, { backgroundColor: theme.colors.background }]}
                testID="taskDetail.newItem"
              />
              <IconButton
                icon="plus"
                mode="contained"
                containerColor={theme.colors.primary}
                iconColor={theme.colors.onPrimary}
                onPress={add}
                accessibilityLabel="Agregar subtarea"
                testID="taskDetail.addItem"
              />
            </View>
          ) : null}
        </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: "700" },
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  section: { padding: spacing.lg, gap: spacing.sm },
  checklistHeader: { flexDirection: "row", alignItems: "center" },
  progressRow: { flexDirection: "row" },
  items: { gap: spacing.xs },
  itemRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: radius.sm + 3, paddingLeft: 2 },
  itemTitle: { flex: 1 },
  addRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
});
