import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, useTheme } from "react-native-paper";

import { usePersonName } from "@/src/features/profile/presentation/hooks/usePersonName";
import { spacing } from "@/src/theme/tokens";
import { isEdited, MemberReview } from "../../domain/entities/MemberReview";
import { sinceText } from "./sinceText";

// Una reseña del creador tal como se lee en el historial: el texto, con una
// comilla, y debajo quién la firmó y cuándo («editada» si cambió después). Sin
// caja propia: va dentro de la tarjeta de quien la muestre.
export function ReviewQuote({ review, testID = `reviewQuote.${review.id}` }: { review: MemberReview; testID?: string }) {
  const theme = useTheme();
  const author = usePersonName(review.reviewerId, "el creador");
  const when = review.updatedAt ?? review.createdAt;
  const muted = { color: theme.colors.onSurfaceVariant };
  return (
    <View style={styles.root} testID={testID}>
      <View style={styles.body}>
        <Icon source="format-quote-open" size={20} color={theme.colors.primary} />
        <Text variant="bodyLarge" style={styles.flex} testID={`${testID}.body`}>
          {review.body}
        </Text>
      </View>
      <Text variant="labelMedium" style={[muted, styles.signature]} numberOfLines={2} testID={`${testID}.author`}>
        Firmada por {author}
        {when ? ` · ${isEdited(review) ? "editada " : ""}${sinceText(when)}` : ""}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  body: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xs },
  flex: { flex: 1 },
  // Alineada con el texto, no con la comilla.
  signature: { paddingLeft: 20 + spacing.xs },
});
