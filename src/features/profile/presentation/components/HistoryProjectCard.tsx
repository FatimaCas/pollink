import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { MemberReview } from "@/src/features/reviews/domain/entities/MemberReview";
import { ReviewQuote } from "@/src/features/reviews/presentation/components/ReviewQuote";
import { radius, spacing } from "@/src/theme/tokens";

// Un proyecto en el historial de colaboración. La pantalla trata de la persona,
// no de los proyectos: la tarjeta lleva solo el título y, si el creador la dejó,
// la reseña sobre su trabajo con su firma. De qué va el proyecto se lee en su
// detalle, que se abre al tocarla.
export function HistoryProjectCard({
  title,
  review,
  onPress,
  testID,
}: {
  title: string;
  review: MemberReview | null;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <TouchableRipple
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      borderless
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}
      testID={testID}
    >
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text variant="titleMedium" style={styles.title} numberOfLines={2} testID={`${testID}.title`}>
            {title}
          </Text>
          <Icon source="chevron-right" size={20} color={theme.colors.onSurfaceVariant} />
        </View>
        {review ? (
          <View style={[styles.review, { borderTopColor: theme.colors.outlineVariant }]}>
            <ReviewQuote review={review} testID={`${testID}.review`} />
          </View>
        ) : null}
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, marginHorizontal: spacing.gutter, overflow: "hidden" },
  content: { padding: spacing.lg, gap: spacing.md },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  title: { flex: 1, fontWeight: "700" },
  review: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md },
});
