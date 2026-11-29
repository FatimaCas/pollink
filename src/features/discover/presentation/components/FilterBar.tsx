import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

import { spacing } from "@/src/theme/tokens";
import { activeCount, ProjectFilter } from "../../domain/entities/ProjectFilter";
import { CONTROL_HEIGHT } from "./FeedModePicker";

// La barra junto al selector de modo: el botón «Filtros (n)» y, con filtros,
// cuántos proyectos los cumplen. Los filtros puestos se ven y se quitan dentro
// de la hoja que abre el botón.
export function FilterBar({ filter, total, onOpen }: { filter: ProjectFilter; total: number; onOpen: () => void }) {
  const theme = useTheme();
  const count = activeCount(filter);
  return (
    <View style={styles.bar}>
      <Button
        mode={count > 0 ? "contained-tonal" : "outlined"}
        compact
        icon="tune-variant"
        onPress={onOpen}
        textColor={theme.colors.onSurface}
        buttonColor={count > 0 ? theme.colors.primaryContainer : undefined}
        style={count > 0 ? undefined : { borderColor: theme.colors.outlineVariant }}
        contentStyle={styles.button}
        testID={FilterBar.openKey}
      >
        {count > 0 ? `Filtros (${count})` : "Filtros"}
      </Button>
      {count > 0 ? (
        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }} testID={FilterBar.totalKey}>
          {total === 1 ? "1 proyecto" : `${total} proyectos`}
        </Text>
      ) : null}
    </View>
  );
}

FilterBar.openKey = "discover.filters.open";
FilterBar.totalKey = "discover.total";

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  button: { height: CONTROL_HEIGHT },
});
