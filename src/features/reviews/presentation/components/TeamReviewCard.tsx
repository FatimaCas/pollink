import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, HelperText, Icon, Text, TextInput, useTheme } from "react-native-paper";

import { PersonAvatar } from "@/src/core/components/PersonAvatar";
import { radius, spacing } from "@/src/theme/tokens";
import { isEdited, REVIEW_MAX_LENGTH } from "../../domain/entities/MemberReview";
import { TeamReviewRow } from "../viewmodels/useTeamReviewsViewModel";
import { sinceText } from "./sinceText";

// Una persona en «Reseñar al equipo»: quién es y cuántas tareas terminó, y
// debajo su reseña (con «Editar») o el campo para escribirla.
export function TeamReviewCard({
  row,
  disabled,
  onChange,
  onSave,
  onEdit,
  onCancel,
  testID,
}: {
  row: TeamReviewRow;
  // Otra reseña se está guardando.
  disabled: boolean;
  onChange: (text: string) => void;
  onSave: () => void;
  onEdit: () => void;
  onCancel: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const muted = { color: theme.colors.onSurfaceVariant };
  const { review } = row;
  const when = review ? (review.updatedAt ?? review.createdAt) : null;
  const facts = [
    row.left ? "Ya no está en el proyecto" : null,
    row.tasksDone === null ? null : row.tasksDone === 1 ? "Terminó 1 tarea" : `Terminó ${row.tasksDone} tareas`,
  ].filter(Boolean);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.colors.elevation.level1, borderColor: review && !row.editing ? theme.colors.outlineVariant : theme.colors.primary },
      ]}
      testID={testID}
    >
      <View style={styles.header}>
        <PersonAvatar name={row.name} photo={row.photo} size={44} />
        <View style={styles.identity}>
          <Text variant="titleMedium" style={styles.bold} numberOfLines={1} testID={`${testID}.name`}>
            {row.name}
          </Text>
          {facts.length > 0 ? (
            <Text variant="bodySmall" style={muted} testID={`${testID}.facts`}>
              {facts.join(" · ")}
            </Text>
          ) : null}
        </View>
        {review && !row.editing ? <Icon source="check-circle" size={22} color={theme.colors.onSurface} /> : null}
      </View>

      {review && !row.editing ? (
        <View style={styles.saved}>
          <Text variant="bodyMedium" testID={`${testID}.body`}>
            {review.body}
          </Text>
          <View style={styles.savedFooter}>
            <Text variant="labelSmall" style={[muted, styles.flex]}>
              {when ? `${isEdited(review) ? "Editada" : "Escrita"} ${sinceText(when)}` : ""}
            </Text>
            <Button compact icon="pencil-outline" textColor={theme.colors.onSurface} onPress={onEdit} disabled={disabled} testID={`${testID}.edit`}>
              Editar
            </Button>
          </View>
        </View>
      ) : (
        <View style={styles.form}>
          <TextInput
            mode="outlined"
            placeholder={`¿Cómo trabajó ${row.name.split(" ")[0]}? Qué aportó, cómo cumplió, qué destacarías.`}
            value={row.draft}
            onChangeText={onChange}
            multiline
            numberOfLines={4}
            maxLength={REVIEW_MAX_LENGTH}
            disabled={row.saving}
            error={!!row.error}
            style={{ backgroundColor: theme.colors.background }}
            testID={`${testID}.input`}
          />
          <View style={styles.formFooter}>
            <Text variant="labelSmall" style={[muted, styles.flex]} testID={`${testID}.count`}>
              {row.draft.length}/{REVIEW_MAX_LENGTH}
            </Text>
            {review ? (
              <Button compact textColor={theme.colors.onSurface} onPress={onCancel} disabled={row.saving} testID={`${testID}.cancel`}>
                Cancelar
              </Button>
            ) : null}
            <Button
              mode="contained"
              compact
              icon="check"
              onPress={onSave}
              loading={row.saving}
              disabled={disabled || row.saving || row.draft.trim() === ""}
              testID={`${testID}.save`}
            >
              Guardar
            </Button>
          </View>
          {row.error ? (
            <HelperText type="error" padding="none" testID={`${testID}.error`}>
              {row.error}
            </HelperText>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  identity: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  flex: { flex: 1 },
  saved: { gap: spacing.xs },
  savedFooter: { flexDirection: "row", alignItems: "center" },
  form: { gap: spacing.sm },
  formFooter: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
