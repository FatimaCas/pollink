import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button, Icon, Text, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { TrustMetrics } from "../../domain/entities/TrustMetrics";
import { TrustIndicators } from "./TrustIndicators";

// La sección «Confianza» de un perfil: los indicadores en una tarjeta, justo
// debajo de «Sobre mí». Se calculan del historial de colaboración: sin
// historial no hay números, y si no se pudieron calcular se dice por qué y se
// ofrece reintentar, nunca ceros. Los datos llegan de `useTrustMetrics` en la
// pantalla, que también alimenta la pastilla de la cabecera.
export function TrustSection({
  metrics,
  loading,
  error,
  onRetry,
  own,
  testID = "trustSection",
}: {
  metrics: TrustMetrics | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  // Es el perfil de quien mira: cambia la persona gramatical del aviso.
  own: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const muted = { color: theme.colors.onSurfaceVariant };

  let body: React.ReactNode;
  if (loading && !metrics) {
    body = <ActivityIndicator style={styles.loading} testID={TrustSection.loadingKey} />;
  } else if (error) {
    body = (
      <View style={styles.message} testID={TrustSection.errorKey}>
        <Icon source="cloud-off-outline" size={32} color={theme.colors.error} />
        <Text variant="bodyMedium" style={styles.centered}>
          {error}
        </Text>
        <Button onPress={onRetry} testID={TrustSection.retryKey}>
          Reintentar
        </Button>
      </View>
    );
  } else if (metrics?.hasHistory) {
    body = <TrustIndicators metrics={metrics} />;
  } else {
    body = (
      <View style={styles.message} testID={TrustSection.emptyKey}>
        <Icon source="hexagon-multiple-outline" size={36} color={theme.colors.primary} />
        <Text variant="titleSmall" style={styles.bold}>
          Todavía no hay indicadores
        </Text>
        <Text variant="bodyMedium" style={[styles.centered, muted]}>
          Aparecen cuando {own ? "colabores" : "colabora"} en un proyecto.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root} testID={testID}>
      <Text variant="titleLarge">Confianza</Text>
      <View style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}>{body}</View>
    </View>
  );
}

TrustSection.loadingKey = "trustSection.loading";
TrustSection.errorKey = "trustSection.error";
TrustSection.retryKey = "trustSection.retry";
TrustSection.emptyKey = "trustSection.empty";

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  card: { borderWidth: 1, borderRadius: radius.md, padding: spacing.lg },
  loading: { paddingVertical: spacing.xl },
  message: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  centered: { textAlign: "center" },
  bold: { fontWeight: "700" },
});
