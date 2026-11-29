import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { IconButton, Text, TouchableRipple, useTheme } from "react-native-paper";

import { RemoteImage } from "@/src/features/files/presentation/components/RemoteImage";
import { radius, spacing } from "@/src/theme/tokens";
import { Project } from "../../domain/entities/Project";
import { ProjectStatusLabel } from "./ProjectStatusLabel";

// Un proyecto en la pestaña Proyectos, como la tarjeta del Figma: el nombre
// arriba en pequeño, la descripción en grande y, abajo, cuántos miembros
// tiene, su estado y —en los propios— cuántas solicitudes esperan respuesta.
// `note` es una marca corta a la derecha del nombre (p. ej. «Pendiente»). Con
// `onToggleSaved` lleva el marcador de guardado (la sección «Guardados»).
// Basta con lo que se pinta: sirve también para el `DiscoverProject` de
// Guardados, que puede no traer los miembros (entonces no se muestran).
export type MyProjectCardProject = Pick<Project, "id" | "title" | "description" | "status"> & {
  memberCount: number | null;
  imageUrl?: string | null;
};

export function MyProjectCard({
  project,
  onPress,
  requestCount,
  note,
  saved,
  onToggleSaved,
  testID = `myProjectCard.${project.id}`,
}: {
  project: MyProjectCardProject;
  onPress: () => void;
  requestCount?: number;
  note?: string;
  saved?: boolean;
  onToggleSaved?: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const members =
    project.memberCount == null ? null : `${project.memberCount} ${project.memberCount === 1 ? "Miembro" : "Miembros"}`;
  return (
    <TouchableRipple
      onPress={onPress}
      style={[styles.card, { backgroundColor: theme.colors.primaryContainer }]}
      accessibilityRole="button"
      accessibilityLabel={project.title}
      testID={testID}
    >
      <View style={styles.content}>
        {project.imageUrl ? (
          <View style={styles.photo}>
            <RemoteImage fileRef={project.imageUrl} style={StyleSheet.absoluteFill} testID={`${testID}.photo`} />
          </View>
        ) : null}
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
          {onToggleSaved ? (
            <IconButton
              icon={saved ? "bookmark" : "bookmark-outline"}
              iconColor={theme.colors.onSurface}
              size={20}
              style={styles.save}
              onPress={onToggleSaved}
              accessibilityLabel={saved ? "Quitar de guardados" : "Guardar proyecto"}
              testID={`${testID}.save`}
            />
          ) : null}
        </View>
        <Text variant="titleMedium" numberOfLines={2} style={{ color: theme.colors.onSurfaceVariant }}>
          {project.description}
        </Text>
        <View style={styles.footer}>
          {members ? (
            <View style={styles.item}>
              <MaterialCommunityIcons name="account-group" size={18} color={theme.colors.onSurface} />
              <Text variant="labelMedium" testID={`${testID}.members`}>
                {members}
              </Text>
            </View>
          ) : null}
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
  photo: { aspectRatio: 16 / 7, borderRadius: radius.sm, overflow: "hidden", marginBottom: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1 },
  // El botón no agranda la fila: se come su margen y parte del relleno.
  save: { margin: -spacing.sm, marginLeft: 0 },
  note: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  footer: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.sm },
  item: { flexDirection: "row", alignItems: "center", gap: 4 },
  spacer: { flex: 1 },
});
