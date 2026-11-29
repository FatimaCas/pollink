import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Text, TouchableRipple, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { Project } from "../../domain/entities/Project";
import { ProjectStatusLabel } from "./ProjectStatusLabel";

// Un proyecto en la pestaña Proyectos, como la tarjeta del Figma: el nombre
// arriba en pequeño, la descripción en grande y, abajo, cuántos miembros
// tiene, su estado y —en los propios— cuántas solicitudes esperan respuesta.
// `note` es una marca corta a la derecha del nombre (p. ej. «Pendiente»).
export function MyProjectCard({
  project,
  onPress,
  requestCount,
  note,
  testID = `myProjectCard.${project.id}`,
}: {
  project: Project;
  onPress: () => void;
  requestCount?: number;
  note?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const members = `${project.memberCount} ${project.memberCount === 1 ? "Miembro" : "Miembros"}`;
  return (
    <TouchableRipple
      onPress={onPress}
      style={[styles.card, { backgroundColor: theme.colors.primaryContainer }]}
      accessibilityRole="button"
      accessibilityLabel={project.title}
      testID={testID}
    >
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text variant="labelLarge" numberOfLines={1} style={styles.title}>
            {project.title}
          </Text>
          {note ? (
            <View style={[styles.note, { backgroundColor: theme.colors.primary }]} testID={`${testID}.note`}>
              <Text variant="labelSmall" style={{ color: theme.colors.onPrimary }}>
                {note}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="titleMedium" numberOfLines={2} style={{ color: theme.colors.onSurfaceVariant }}>
          {project.description}
        </Text>
        <View style={styles.footer}>
          <View style={styles.item}>
            <MaterialCommunityIcons name="account-group" size={18} color={theme.colors.onSurface} />
            <Text variant="labelMedium" testID={`${testID}.members`}>
              {members}
            </Text>
          </View>
          <View style={styles.spacer} />
          <ProjectStatusLabel status={project.status} testID={`${testID}.status`} />
          {requestCount !== undefined ? (
            <View style={styles.item}>
              <MaterialCommunityIcons name="email-outline" size={14} color={theme.colors.onSurface} />
              <Text variant="labelSmall" testID={`${testID}.requests`}>
                ({requestCount}) {requestCount === 1 ? "Solicitud" : "Solicitudes"}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, marginHorizontal: spacing.gutter, marginBottom: spacing.md, overflow: "hidden" },
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1 },
  note: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  footer: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.sm },
  item: { flexDirection: "row", alignItems: "center", gap: 4 },
  spacer: { flex: 1 },
});
