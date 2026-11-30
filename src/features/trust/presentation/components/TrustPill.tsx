import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";

// La pastilla «NN% Confianza» del perfil (Figma): el índice general de
// compromiso. «—» mientras carga, si falló o si no hay datos. Es solo un
// resumen: el detalle va en la sección «Confianza» del mismo perfil.
export function TrustPill({ score, testID = "trustPill" }: { score: number | null; testID?: string }) {
  const theme = useTheme();
  const label = `${score === null ? "—" : `${score}%`} Confianza`;
  return (
    <View
      style={[styles.pill, { backgroundColor: theme.colors.secondaryContainer, borderColor: theme.colors.primary }]}
      accessible
      accessibilityLabel={label}
      testID={testID}
    >
      <Icon source="hexagon" size={12} color={theme.colors.onSecondaryContainer} />
      <Text variant="labelMedium" style={{ color: theme.colors.onSecondaryContainer }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
});
