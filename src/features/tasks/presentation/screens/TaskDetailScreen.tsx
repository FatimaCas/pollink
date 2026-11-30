import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, Text, TextInput, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DayPickerModal } from "@/src/core/components/DayPickerModal";
import { EmptyState } from "@/src/core/components/EmptyState";
import { SegmentedTabs } from "@/src/core/components/SegmentedTabs";
import { systemClock } from "@/src/core/utils/clock";
import type { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { checklistProgress } from "../../domain/entities/ProjectTask";
import { ChecklistEditor } from "../components/ChecklistEditor";
import { TaskComments } from "../components/TaskComments";
import { TaskHero } from "../components/TaskHero";
import { useTaskDetailViewModel } from "../viewmodels/useTaskDetailViewModel";

type Tab = "description" | "comments";

const TABS: { value: Tab; label: string }[] = [
  { value: "description", label: "Descripción" },
  { value: "comments", label: "Comentarios" },
];

// El progreso de una tarea (la `task_progress_page` de Imker): una tarjeta con
// el estado, el título, la fecha límite (en rojo si venció) y quién la reservó,
// y dos pestañas. «Descripción»: la
// descripción y el checklist con su avance (editables por quien la reservó) y
// «Guardar»; completar el checklist la termina. «Comentarios»: los del equipo.
// Cambiar de pestaña no pierde lo que se está editando.
export default function TaskDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<RouteProp<RootStackParamList, "TaskDetail">>();
  const vm = useTaskDetailViewModel(params.projectId, params.taskId);
  const [picking, setPicking] = useState(false);
  const [tab, setTab] = useState<Tab>("description");
  const scroll = useRef<ScrollView>(null);
  // Si la caja de comentarios tiene el foco. Al cerrar el teclado con «atrás» el
  // foco se queda y tocarla otra vez no dispara `onFocus`: por eso se escucha el
  // teclado, no el foco, para mostrar «Comentar» y la lista sobre él.
  const commenting = useRef(false);
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      if (commenting.current) scroll.current?.scrollToEnd({ animated: true });
    });
    return () => sub.remove();
  }, []);

  if (vm.loading) return <ActivityIndicator style={styles.center} testID="taskDetail.loading" />;
  if (vm.error || !vm.task) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos abrir la tarea"
        message={vm.error ?? undefined}
        action={<Button textColor={theme.colors.onSurface} onPress={vm.reload} testID="taskDetail.retry">Reintentar</Button>}
      />
    );
  }
  const { task } = vm;
  const muted = { color: theme.colors.onSurfaceVariant };
  // El avance del borrador (lo que se ve marcado), no el de lo ya guardado.
  const draft = { ...task, subtasks: vm.subtasks };

  const cardStyle = [styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }];

  return (
    // El teclado no debe tapar «Comentar» ni la lista: la pantalla sube con él.
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        ref={scroll}
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <TaskHero
          task={task}
          overdue={vm.overdue}
          assignee={vm.assignee}
          canEditDeadline={vm.canEditDeadline}
          savingDeadline={vm.savingDeadline}
          onEditDeadline={() => setPicking(true)}
          onClearDeadline={() => vm.saveDeadline(null)}
        />

        <SegmentedTabs options={TABS} selected={tab} onSelect={setTab} testID="taskDetail.tabs" />

        {tab === "comments" ? (
          <TaskComments
            task={task}
            onInputFocus={() => {
              commenting.current = true;
            }}
            onInputBlur={() => {
              commenting.current = false;
            }}
          />
        ) : (
          <>
            {vm.readOnlyReason ? (
              <View style={[styles.notice, { backgroundColor: theme.colors.elevation.level3 }]}>
                <MaterialCommunityIcons name="lock-outline" size={18} color={theme.colors.onSurfaceVariant} />
                <Text variant="bodySmall" style={[styles.flex, muted]}>
                  {vm.readOnlyReason}
                </Text>
              </View>
            ) : null}

            <View style={[cardStyle, styles.section]}>
              <Text variant="titleSmall" style={styles.bold}>
                Descripción
              </Text>
              <TextInput
                mode="outlined"
                value={vm.description}
                onChangeText={vm.setDescription}
                placeholder={vm.canWork ? "¿Qué hay que hacer?" : "Sin descripción."}
                multiline
                numberOfLines={3}
                editable={vm.canWork}
                style={{ backgroundColor: theme.colors.background }}
                testID="taskDetail.description"
              />
            </View>

            <ChecklistEditor
              subtasks={vm.subtasks}
              progress={checklistProgress(draft)}
              canWork={vm.canWork}
              onToggle={vm.toggleSubtask}
              onRemove={vm.removeSubtask}
              onAdd={vm.addSubtask}
            />

            {vm.canWork ? (
              <Button
                mode="contained"
                icon="content-save-outline"
                onPress={vm.save}
                loading={vm.saving}
                disabled={!vm.dirty || vm.saving}
                contentStyle={styles.cta}
                testID="taskDetail.save"
              >
                Guardar
              </Button>
            ) : null}
          </>
        )}

        <DayPickerModal
          visible={picking}
          initial={task.deadline}
          minDay={systemClock()}
          onDismiss={() => setPicking(false)}
          onConfirm={async (picked) => {
            setPicking(false);
            await vm.saveDeadline(picked);
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { marginTop: spacing.xl },
  content: { padding: spacing.gutter, gap: spacing.md },
  bold: { fontWeight: "700" },
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  hero: { flexDirection: "row" },
  stripe: { width: 5 },
  heroBody: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  status: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  deadlineRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: 6 },
  deadlineActions: { flexDirection: "row" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  notice: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
  section: { padding: spacing.lg, gap: spacing.sm },
  checklistHeader: { flexDirection: "row", alignItems: "center" },
  progressRow: { flexDirection: "row" },
  items: { gap: spacing.xs },
  itemRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: radius.sm + 3, paddingLeft: 2 },
  itemTitle: { flex: 1 },
  addRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  cta: { height: 48 },
});
