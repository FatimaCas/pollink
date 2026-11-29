import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";

// «Completa tu perfil»: aparece mientras falte la carrera o alguna habilidad.
// El Figma no la dibuja; sigue la de Imker: tarjeta entera tocable, con flecha.
export function CompleteProfileCard({ onPress, testID = "completeProfileCard" }: { onPress: () => void; testID?: string }) {
  const theme = useTheme();
  return (
    <TouchableRipple
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Completa tu perfil"
      style={[styles.card, { backgroundColor: theme.colors.tertiaryContainer }]}
      testID={testID}
    >
      <View style={styles.row}>
        <Icon source="account-alert-outline" size={28} color={theme.colors.onTertiaryContainer} />
        <View style={styles.texts}>
          <Text variant="titleMedium" style={[styles.title, { color: theme.colors.onTertiaryContainer }]}>
            Completa tu perfil
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onTertiaryContainer }}>
            Agrega tu carrera y tus habilidades para que los equipos sepan qué puedes aportar.
          </Text>
        </View>
        <Icon source="chevron-right" size={24} color={theme.colors.onTertiaryContainer} />
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: spacing.lg, marginHorizontal: spacing.gutter },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  texts: { flex: 1, gap: spacing.xs },
  title: { fontWeight: "700" },
});
