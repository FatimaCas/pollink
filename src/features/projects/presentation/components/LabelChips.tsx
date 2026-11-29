import React from "react";
import { StyleSheet, View } from "react-native";
import { Chip, Text, useTheme } from "react-native-paper";

import { spacing } from "@/src/theme/tokens";

// Carreras o conocimientos de un proyecto, de solo lectura: chips amarillos
// como en las tarjetas (`brand`) o grises como los de habilidades del Figma
// (`neutral`), o una frase si no hay ninguno.
export function LabelChips({
  labels,
  emptyText,
  tone = "brand",
  testID,
}: {
  labels: readonly string[];
  emptyText: string;
  tone?: "brand" | "neutral";
  testID?: string;
}) {
  const theme = useTheme();
  const background = tone === "brand" ? theme.colors.primary : theme.colors.surfaceVariant;
  const text = tone === "brand" ? theme.colors.onPrimary : theme.colors.onSurface;
  if (labels.length === 0) {
    return (
      <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }} testID={testID}>
        {emptyText}
      </Text>
    );
  }
  return (
    <View style={styles.wrap} testID={testID}>
      {labels.map((label) => (
        <Chip key={label} compact style={{ backgroundColor: background }} textStyle={{ color: text }}>
          {label}
        </Chip>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
