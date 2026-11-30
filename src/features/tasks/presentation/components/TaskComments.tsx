import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Avatar, Button, Icon, Text, TextInput, useTheme } from "react-native-paper";

import { initialsOf } from "@/src/core/components/PersonRow";
import { systemClock } from "@/src/core/utils/clock";
import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { Formatters } from "@/src/core/utils/formatters";
import { radius, spacing } from "@/src/theme/tokens";
import { ProjectTask } from "../../domain/entities/ProjectTask";
import { useTaskCommentsViewModel } from "../viewmodels/useTaskCommentsViewModel";

// Comentarios de una tarea (como en Imker): caja para escribir, «Comentar» y la
// lista del más nuevo al más viejo, cada uno como un globo con su autor. No hay diseño en Figma: sale de Imker con
// los tokens de Pollink.
export function TaskComments({ task, onInputFocus, onInputBlur }: { task: ProjectTask; onInputFocus?: () => void; onInputBlur?: () => void }) {
  const theme = useTheme();
  const show = useSnackbar();
  const vm = useTaskCommentsViewModel(task);
  const [text, setText] = useState("");

  const submit = async () => {
    const error = await vm.send(text);
    if (error === null) setText("");
    else show(error, { error: true });
  };

  const total = vm.comments.length;
  const muted = { color: theme.colors.onSurfaceVariant };
  return (
    <View style={styles.root} testID="taskComments">
      <View style={[styles.composer, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}>
        <TextInput
          mode="outlined"
          placeholder="Añade un comentario..."
          value={text}
          onChangeText={setText}
          onFocus={onInputFocus}
          onBlur={onInputBlur}
          multiline
          numberOfLines={2}
          style={{ backgroundColor: theme.colors.background }}
          testID="taskComments.input"
        />
        <Button
          mode="contained"
          icon="send"
          style={styles.send}
          onPress={submit}
          loading={vm.sending}
          disabled={vm.sending || text.trim() === ""}
          testID="taskComments.send"
        >
          Comentar
        </Button>
      </View>

      {total === 0 ? (
        !vm.loaded ? (
          <ActivityIndicator style={styles.center} testID="taskComments.loading" />
        ) : (
          <View style={styles.center}>
            <Icon source={vm.error ? "cloud-off-outline" : "comment-text-multiple-outline"} size={36} color={theme.colors.outline} />
            <Text variant="bodyMedium" style={[styles.centerText, muted]} testID="taskComments.empty">
              {vm.error ?? "Aún no hay comentarios. ¡Sé el primero!"}
            </Text>
            {vm.error ? (
              <Button textColor={theme.colors.onSurface} onPress={vm.reload} testID="taskComments.retry">
                Reintentar
              </Button>
            ) : null}
          </View>
        )
      ) : (
        <>
          <Text variant="labelLarge" style={muted} testID="taskComments.count">
            {total} comentario{total === 1 ? "" : "s"}
          </Text>
          {vm.comments.map((comment) => {
            const author = vm.authorOf(comment);
            return (
              <View key={comment.id} style={styles.comment} testID="taskComments.item">
                <Avatar.Text
                  size={32}
                  label={initialsOf(author)}
                  color={theme.colors.onPrimary}
                  style={{ backgroundColor: theme.colors.primary }}
                />
                <View style={[styles.bubble, { backgroundColor: theme.colors.elevation.level2, borderColor: theme.colors.outlineVariant }]}>
                  <View style={styles.header}>
                    <Text variant="labelLarge" style={[styles.bold, styles.author]} numberOfLines={1}>
                      {author}
                    </Text>
                    {comment.createdAt ? (
                      <Text variant="labelSmall" style={muted}>
                        {Formatters.relative(comment.createdAt, systemClock())}
                      </Text>
                    ) : null}
                  </View>
                  <Text variant="bodyMedium">{comment.body}</Text>
                </View>
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  bold: { fontWeight: "700" },
  composer: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  send: { alignSelf: "flex-end" },
  center: { marginTop: spacing.lg, alignItems: "center", gap: spacing.sm },
  centerText: { textAlign: "center" },
  comment: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  bubble: { flex: 1, borderWidth: 1, borderRadius: radius.md, borderTopLeftRadius: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: 2 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  author: { flexShrink: 1 },
});
