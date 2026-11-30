import { useNavigation } from "@react-navigation/native";
import React from "react";
import { ActivityIndicator, FlatList, StyleSheet } from "react-native";
import { Button } from "react-native-paper";

import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";
import { EmptyState } from "@/src/core/components/EmptyState";
import { spacing } from "@/src/theme/tokens";
import { MyProjectCard } from "@/src/features/projects/presentation/components/MyProjectCard";
import { useSavedProjectsViewModel } from "../viewmodels/useSavedProjectsViewModel";

// La sección «Guardados» de «Otros proyectos». Usa la misma tarjeta que el
// resto de la pestaña Proyectos, con el marcador para quitarlo.
export function SavedProjectsView() {
  const navigation = useNavigation();
  const vm = useSavedProjectsViewModel();
  const { reload } = vm;

  // Se guarda desde Descubrir: al volver a esta pestaña se vuelve a leer.
  useRefreshOnFocus(reload);

  if (vm.loading) return <ActivityIndicator style={styles.center} testID={SavedProjectsView.loadingKey} />;

  if (vm.error && vm.projects.length === 0) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar tus guardados"
        message={vm.error}
        action={
          <Button mode="contained" onPress={vm.reload} testID={SavedProjectsView.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  return (
    <FlatList
      data={vm.projects}
      keyExtractor={(project) => project.id}
      contentContainerStyle={styles.list}
      refreshing={vm.refreshing}
      onRefresh={vm.reload}
      ListEmptyComponent={
        <EmptyState icon="bookmark-outline" title="Aún no guardas proyectos" message="Toca el marcador de un proyecto en Descubrir para guardarlo y verlo aquí." />
      }
      renderItem={({ item }) => (
        <MyProjectCard
          project={item}
          saved
          onPress={() => navigation.navigate("ProjectDetail", { projectId: item.id })}
          onToggleSaved={() => vm.unsave(item)}
          testID={`saved.card.${item.id}`}
        />
      )}
    />
  );
}

SavedProjectsView.loadingKey = "saved.loading";
SavedProjectsView.retryKey = "saved.retry";

const styles = StyleSheet.create({
  center: { marginTop: spacing.xl },
  // Como las listas de Pendientes y Activos.
  list: { flexGrow: 1, paddingTop: spacing.xs, paddingBottom: spacing.xl },
});
