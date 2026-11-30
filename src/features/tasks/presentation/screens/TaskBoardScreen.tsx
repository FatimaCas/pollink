import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Button, FAB, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/core/components/EmptyState";
import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import { spacing } from "@/src/theme/tokens";
import { TaskStatus } from "../../domain/entities/TaskStatus";
import { NewTaskSheet } from "../components/NewTaskSheet";
import { TaskCard } from "../components/TaskCard";
import { TaskStatusTabs } from "../components/TaskStatusTabs";
import { useTaskBoardViewModel } from "../viewmodels/useTaskBoardViewModel";

const EMPTY: Record<TaskStatus, { icon: React.ComponentProps<typeof EmptyState>["icon"]; title: string; message: string }> = {
  todo: { icon: "clipboard-text-outline", title: "No hay tareas pendientes", message: "Crea una con «Nueva tarea»." },
  doing: { icon: "progress-clock", title: "No hay tareas en progreso", message: "Reserva una pendiente para empezarla." },
  done: { icon: "check-circle-outline", title: "Todavía no hay tareas terminadas", message: "Una tarea se termina al completar su checklist." },
};

// El tablero de tareas de un proyecto (el «Gabinete de tareas» de Imker): el
// avance del proyecto arriba, una ficha por estado con su cuenta (en el
// teléfono las columnas caben de una en una) y «Nueva tarea» flotando abajo.
// La barra Miembros · Tareas · Asignaciones es de `ProjectWorkspace`, que monta
// este cuerpo.
export function TaskBoardTab({ projectId }: { projectId: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const board = useTaskBoardViewModel(projectId);
  // Al volver del detalle el estado de una tarea pudo cambiar: se relee el
  // tablero (la primera vez ya lo cargó el view model).
  const firstFocus = useRef(true);
  const { reload } = board;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false;
      else reload();
    }, [reload]),
  );
  const [column, setColumn] = useState<TaskStatus>("todo");
  const [sheetOpen, setSheetOpen] = useState(false);

  // Una tarea nueva nace pendiente: se vuelve a esa pestaña para verla.
  const createTask: typeof board.createTask = async (values) => {
    const created = await board.createTask(values);
    if (created) setColumn("todo");
    return created;
  };

  const counts = { todo: board.byStatus.todo.length, doing: board.byStatus.doing.length, done: board.byStatus.done.length };
  const total = board.total;
  const percent = total === 0 ? 0 : Math.round((counts.done * 100) / total);
  const empty = EMPTY[column];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {board.loading ? (
        <ActivityIndicator style={styles.center} testID="taskBoard.loading" />
      ) : board.error ? (
        <EmptyState
          icon="alert-circle-outline"
          title="No pudimos cargar las tareas"
          message={board.error}
          action={<Button textColor={theme.colors.onSurface} onPress={board.reload}>Reintentar</Button>}
        />
      ) : (
        <FlatList
          data={board.byStatus[column]}
          keyExtractor={(task) => task.id}
          contentContainerStyle={[styles.list, { paddingBottom: 96 + insets.bottom }]}
          refreshing={board.refreshing}
          onRefresh={board.reload}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.summary} testID="taskBoard.summary">
                <View style={styles.summaryText}>
                  <Text variant="titleMedium" style={styles.bold}>
                    {total === 0 ? "Sin tareas todavía" : `${percent} % completado`}
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {total === 1 ? "1 tarea" : `${total} tareas`} · {counts.done} terminada{counts.done === 1 ? "" : "s"}
                  </Text>
                </View>
                <View style={styles.summaryBar}>
                  <ProgressTrack progress={percent / 100} height={8} />
                </View>
              </View>
              <TaskStatusTabs counts={counts} selected={column} onSelect={setColumn} testID="taskBoard.tabs" />
            </View>
          }
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={<EmptyState icon={empty.icon} title={empty.title} message={empty.message} />}
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              currentUserId={board.userId}
              busy={board.busyTaskId === item.id}
              onOpen={() => navigation.navigate("TaskDetail", { projectId, taskId: item.id })}
              onReserve={() => board.reserve(item)}
            />
          )}
        />
      )}

      <FAB
        icon="plus"
        label="Nueva tarea"
        onPress={() => setSheetOpen(true)}
        style={[styles.fab, { bottom: spacing.lg + insets.bottom, backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        testID="taskBoard.new"
      />
      <NewTaskSheet
        visible={sheetOpen}
        creating={board.creating}
        onDismiss={() => setSheetOpen(false)}
        onSubmit={createTask}
      />
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xl },
  list: { padding: spacing.gutter, flexGrow: 1 },
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  summary: { gap: spacing.sm },
  summaryText: { gap: 2 },
  summaryBar: { flexDirection: "row" },
  bold: { fontWeight: "700" },
  separator: { height: spacing.md },
  fab: { position: "absolute", right: spacing.gutter },
});
