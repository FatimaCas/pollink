import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Icon, Text, useTheme } from "react-native-paper";

import { HexagonGauge } from "@/src/core/components/HexagonGauge";
import { spacing } from "@/src/theme/tokens";
import { TrustMetrics } from "../../domain/entities/TrustMetrics";

const LABELS = {
  commitment: "Índice general de compromiso",
  fulfillment: "Cumplimiento",
  onTime: "Entrega a tiempo",
  completedProjects: "Proyectos completados",
} as const;

const EXPLANATIONS = {
  commitment: "Promedio de los indicadores que tienen datos.",
  fulfillment: "De las tareas que tomó, cuántas terminó.",
  onTime: "De las tareas con fecha límite, cuántas entregó a tiempo.",
  completedProjects: "De los proyectos en que participó, cuántos llegaron al 100 %.",
} as const;

const PARTS = ["fulfillment", "onTime", "completedProjects"] as const;

const NO_DATA = "Sin datos aún";

// Los indicadores de confianza como un panal: el índice general de compromiso
// en una celda grande y, debajo, los tres que lo componen. Cada celda se llena
// con su porcentaje. Un valor `null` es «sin datos» y se muestra «—», nunca 0 %.
// Qué mide cada uno se despliega con «¿Cómo se calculan?»; `showExplanations`
// lo deja abierto desde el principio.
export function TrustIndicators({
  metrics,
  showExplanations = false,
  testID = "trustIndicators",
}: {
  metrics: TrustMetrics;
  showExplanations?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(showExplanations);
  const muted = { color: theme.colors.onSurfaceVariant };
  const percent = (value: number | null) => (value === null ? NO_DATA : `${value} %`);

  return (
    <View style={styles.root} testID={testID}>
      <View style={styles.hero} testID={`${testID}.commitment`}>
        <HexagonGauge
          value={metrics.commitment}
          size={104}
          textVariant="headlineSmall"
          accessibilityLabel={`${LABELS.commitment}: ${percent(metrics.commitment)}`}
          testID={`${testID}.commitment.value`}
        />
        <View style={styles.heroText}>
          <Text variant="titleMedium" style={styles.bold}>
            {LABELS.commitment}
          </Text>
          <Text variant="bodyMedium" style={muted}>
            {metrics.commitment === null ? NO_DATA : EXPLANATIONS.commitment}
          </Text>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />

      <View style={styles.parts}>
        {PARTS.map((key) => (
          <View key={key} style={styles.part} testID={`${testID}.${key}`}>
            <HexagonGauge value={metrics[key]} size={72} accessibilityLabel={`${LABELS[key]}: ${percent(metrics[key])}`} testID={`${testID}.${key}.value`} />
            <Text variant="labelLarge" style={styles.partLabel} numberOfLines={2}>
              {LABELS[key]}
            </Text>
            {metrics[key] === null ? (
              <Text variant="labelSmall" style={[styles.centered, muted]}>
                {NO_DATA}
              </Text>
            ) : null}
          </View>
        ))}
      </View>

      {expanded ? (
        <View style={styles.explanations} testID={`${testID}.explanations`}>
          {PARTS.map((key) => (
            <View key={key} style={styles.explanation}>
              <Icon source="hexagon" size={14} color={theme.colors.primary} />
              <Text variant="bodyMedium" style={styles.explanationText}>
                <Text variant="bodyMedium" style={styles.bold}>
                  {LABELS[key]}:{" "}
                </Text>
                <Text variant="bodyMedium" style={muted}>
                  {EXPLANATIONS[key]}
                </Text>
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Button
        mode="text"
        compact
        icon={expanded ? "chevron-up" : "information-outline"}
        onPress={() => setExpanded((v) => !v)}
        style={styles.toggle}
        testID={`${testID}.toggle`}
      >
        {expanded ? "Ocultar explicación" : "¿Cómo se calculan?"}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  hero: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  heroText: { flex: 1, gap: spacing.xs },
  bold: { fontWeight: "700" },
  divider: { height: StyleSheet.hairlineWidth },
  parts: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  part: { flex: 1, alignItems: "center", gap: spacing.xs },
  partLabel: { textAlign: "center" },
  centered: { textAlign: "center" },
  explanations: { gap: spacing.sm },
  explanation: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  explanationText: { flex: 1 },
  toggle: { alignSelf: "center" },
});
