import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { Text, useTheme } from "react-native-paper";

import { spacing } from "@/src/theme/tokens";
import { activeCount, ProjectFilter } from "../../domain/entities/ProjectFilter";

// Alto y radio de la fila de búsqueda de Explorar: la barra y este botón los comparten.
export const SEARCH_ROW_HEIGHT = 40;
export const SEARCH_ROW_RADIUS = 4;

// El botón «Filtros (n)» a la derecha de la barra de búsqueda: mismo alto,
// mismo borde amarillo y mismas esquinas. Con filtros puestos se rellena.
// Los filtros se ven y se quitan dentro de la hoja que abre.
export function FilterButton({ filter, onPress }: { filter: ProjectFilter; onPress: () => void }) {
  const theme = useTheme();
  const count = activeCount(filter);
  const label = count > 0 ? `Filtros (${count})` : "Filtros";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={FilterButton.key}
      style={({ pressed }) => [
        styles.button,
        { borderColor: theme.colors.primary },
        count > 0 && { backgroundColor: theme.colors.primaryContainer },
        pressed && { opacity: 0.7 },
      ]}
    >
      <MaterialCommunityIcons name="tune-variant" size={18} color={theme.colors.onSurface} />
      <Text variant="labelLarge">{label}</Text>
    </Pressable>
  );
}

FilterButton.key = "explore.filters.open";

const styles = StyleSheet.create({
  button: {
    height: SEARCH_ROW_HEIGHT,
    borderWidth: 1,
    borderRadius: SEARCH_ROW_RADIUS,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
});
