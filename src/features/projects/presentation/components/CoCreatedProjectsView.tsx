import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";

import { EmptyState } from "@/src/core/components/EmptyState";
import { spacing } from "@/src/theme/tokens";
import { Project } from "../../domain/entities/Project";
import { MyProjectCard } from "./MyProjectCard";

// «Mis proyectos» (la `co_created_projects_page` de Imker): los proyectos que
// la persona creó, con cuántas solicitudes esperan respuesta en cada uno.
export function CoCreatedProjectsView({
  projects,
  requestCounts,
  onOpen,
  onCreate,
  refreshing,
  onRefresh,
}: {
  projects: Project[];
  requestCounts: Record<string, number>;
  onOpen: (project: Project) => void;
  onCreate: () => void;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <FlatList
      data={projects}
      keyExtractor={(project) => project.id}
      contentContainerStyle={styles.list}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListHeaderComponent={
        projects.length > 0 ? (
          <View style={styles.header}>
            <Text variant="titleMedium">Mis proyectos</Text>
            <Button mode="contained" icon="plus" compact onPress={onCreate} testID={CoCreatedProjectsView.createKey}>
              Nuevo
            </Button>
          </View>
        ) : null
      }
      ListEmptyComponent={
        <EmptyState
          icon="lightbulb-on-outline"
          title="Aún no tienes proyectos propios"
          message="Crea uno y desde ahí invita a quienes quieras que colaboren."
          action={
            <Button mode="contained" icon="plus" onPress={onCreate} testID={CoCreatedProjectsView.createFirstKey}>
              Crear mi primer proyecto
            </Button>
          }
        />
      }
      renderItem={({ item }) => (
        <MyProjectCard project={item} requestCount={requestCounts[item.id] ?? 0} onPress={() => onOpen(item)} />
      )}
    />
  );
}

CoCreatedProjectsView.createKey = "projects.create";
CoCreatedProjectsView.createFirstKey = "projects.createFirst";

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.md,
  },
});
