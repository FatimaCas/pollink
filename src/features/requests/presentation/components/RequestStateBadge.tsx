import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, MD3Theme, Text, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { JOIN_REQUEST_STATE_LABELS, JoinRequestState } from "../../domain/entities/JoinRequest";

const ICONS: Record<JoinRequestState, string> = {
  pending: "clock-outline",
  accepted: "check-circle-outline",
  rejected: "close-circle-outline",
  cancelled: "minus-circle-outline",
};

function colorsOf(state: JoinRequestState, theme: MD3Theme) {
  switch (state) {
    case "pending":
      return { bg: theme.colors.secondaryContainer, fg: theme.colors.onSecondaryContainer };
    case "accepted":
      return { bg: theme.colors.primary, fg: theme.colors.onPrimary };
    case "rejected":
      return { bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer };
    case "cancelled":
      return { bg: theme.colors.surfaceVariant, fg: theme.colors.onSurface };
  }
}

// El estado de una solicitud como etiqueta de color: Pendiente, Aceptada,
// Rechazada o Cancelada.
export function RequestStateBadge({ state, testID }: { state: JoinRequestState; testID?: string }) {
  const theme = useTheme();
  const { bg, fg } = colorsOf(state, theme);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]} testID={testID}>
      <Icon source={ICONS[state]} size={14} color={fg} />
      <Text variant="labelMedium" style={{ color: fg }}>
        {JOIN_REQUEST_STATE_LABELS[state]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
});
