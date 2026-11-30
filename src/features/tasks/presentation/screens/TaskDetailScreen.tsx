import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, Checkbox, IconButton, Text, TextInput, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DayPickerModal } from "@/src/core/components/DayPickerModal";
import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import { EmptyState } from "@/src/core/components/EmptyState";
import { SegmentedTabs } from "@/src/core/components/SegmentedTabs";
import { systemClock } from "@/src/core/utils/clock";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { usePersonName } from "@/src/features/profile/presentation/hooks/usePersonName";
import type { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { checklistProgress } from "../../domain/entities/ProjectTask";
import { TaskDeadline } from "../../domain/entities/TaskDeadline";
import { TaskComments } from "../components/TaskComments";
import { taskStatusLook } from "../components/taskStatusLook";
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
  const [newItem, setNewItem] = useState("");
  const [picking, setPicking] = useState(false);
  const [tab, setTab] = useState<Tab>("description");
  const currentUserId = useSession().currentUser()?.userId ?? null;
  const assigneeName = usePersonName(vm.task?.assigneeId ?? "");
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
        action={<Button textColor={theme.colors.onSurface} onPress={vm.reload}>Reintentar</Button>}
      />
    );
  }
  const { task } = vm;
  const muted = { color: theme.colors.onSurfaceVariant };
  const day = task.deadline ? TaskDeadline.formatDay(task.deadline) : "";
  // El avance del borrador (lo que se ve marcado), no el de lo ya guardado.
  const draft = { ...task, subtasks: vm.subtasks };
  const doneCount = vm.subtasks.filter((s) => s.done).length;

  const addItem = () => {
    vm.addSubtask(newItem);
    setNewItem("");
  };

  const look = taskStatusLook(task.status, theme);
  const assignee = task.assigneeId ? (task.assigneeId === currentUserId ? "ti" : assigneeName) : null;
  const deadlineColors = vm.overdue
    ? { bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer }
    : { bg: theme.colors.elevation.level3, fg: theme.colors.onSurface };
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
        <View style={[cardStyle, styles.hero]}>
          <View style={[styles.stripe, { backgroundColor: vm.overdue ? theme.colors.error : look.accent }]} />
          <View style={styles.heroBody}>
            <View style={[styles.status, { backgroundColor: look.container }]} testID="taskDetail.status">
              <MaterialCommunityIcons name={look.icon as never} size={14} color={look.onContainer} />
              <Text variant="labelMedium" style={{ color: look.onContainer }}>
                {look.label}
              </Text>
            </View>
            <Text variant="headlineSmall" style={styles.bold}>
              {task.title}
            </Text>

            {task.deadline || vm.canEditDeadline ? (
              <View style={styles.deadlineRow}>
                <View style={[styles.chip, { backgroundColor: task.deadline ? deadlineColors.bg : theme.colors.elevation.level3 }]}>
                  <MaterialCommunityIcons
                    name={vm.overdue ? "alert-outline" : "calendar-outline"}
                    size={16}
                    color={task.deadline ? deadlineColors.fg : theme.colors.onSurfaceVariant}
                  />
                  <Text
                    variant="labelLarge"
                    style={{ color: task.deadline ? deadlineColors.fg : theme.colors.onSurfaceVariant, fontWeight: vm.overdue ? "700" : undefined }}
                    testID="taskDetail.deadline"
                  >
                    {task.deadline ? (vm.overdue ? `Vencida el ${day}` : `Vence el ${day}`) : "Sin fecha límite"}
                  </Text>
                </View>
                {vm.canEditDeadline ? (
                  <View style={styles.deadlineActions}>
                    <IconButton
                      icon="calendar-edit"
                      size={20}
                      mode="outlined"
                      disabled={vm.savingDeadline}
                      onPress={() => setPicking(true)}
                      accessibilityLabel={task.deadline ? "Cambiar fecha límite" : "Poner fecha límite"}
                      testID="taskDetail.editDeadline"
                    />
                    {task.deadline ? (
                      <IconButton
                        icon="calendar-remove"
                        size={20}
                        mode="outlined"
                        disabled={vm.savingDeadline}
                        onPress={() => vm.saveDeadline(null)}
                        accessibilityLabel="Quitar fecha límite"
                        testID="taskDetail.clearDeadline"
                      />
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}

            <View style={styles.metaRow}>
              <MaterialCommunityIcons name={assignee ? "account-check-outline" : "account-question-outline"} size={16} color={theme.colors.onSurfaceVariant} />
              <Text variant="bodySmall" style={muted} testID="taskDetail.assignee">
                {assignee ? `Reservada por ${assignee}` : "Sin responsable todavía"}
              </Text>
            </View>
          </View>
        </View>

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

            <View style={[cardStyle, styles.section]}>
              <View style={styles.checklistHeader}>
                <Text variant="titleSmall" style={[styles.bold, styles.flex]}>
                  Checklist de progreso
                </Text>
                {vm.subtasks.length > 0 ? (
                  <Text variant="labelLarge" style={muted} testID="taskDetail.progress">
                    {doneCount} de {vm.subtasks.length}
                  </Text>
                ) : null}
              </View>
              {vm.subtasks.length > 0 ? (
                <View style={styles.progressRow}>
                  <ProgressTrack progress={checklistProgress(draft)} height={8} />
                </View>
              ) : (
                <Text variant="bodySmall" style={muted}>
                  Aún no hay subtareas.{vm.canWork ? " Divide la tarea en pasos para ver su avance." : ""}
                </Text>
              )}
              <View style={styles.items}>
                {vm.subtasks.map((item, index) => (
                  <View
                    key={`${index}-${item.title}`}
                    style={[styles.itemRow, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.background }]}
                  >
                    <Checkbox.Android
                      status={item.done ? "checked" : "unchecked"}
                      color={theme.colors.onSurface}
                      disabled={!vm.canWork}
                      onPress={() => vm.toggleSubtask(index)}
                      testID={`taskDetail.item.${index}`}
                    />
                    <Text
                      variant="bodyLarge"
                      style={[styles.itemTitle, item.done && { textDecorationLine: "line-through", color: theme.colors.onSurfaceVariant }]}
                    >
                      {item.title}
                    </Text>
                    {vm.canWork ? (
                      <IconButton icon="close" size={18} onPress={() => vm.removeSubtask(index)} accessibilityLabel="Quitar" />
                    ) : null}
                  </View>
                ))}
              </View>
              {vm.canWork ? (
                <View style={styles.addRow}>
                  <TextInput
                    mode="outlined"
                    dense
                    placeholder="Escribe una subtarea"
                    value={newItem}
                    onChangeText={setNewItem}
                    onSubmitEditing={addItem}
                    style={[styles.itemTitle, { backgroundColor: theme.colors.background }]}
                    testID="taskDetail.newItem"
                  />
                  <IconButton
                    icon="plus"
                    mode="contained"
                    containerColor={theme.colors.primary}
                    iconColor={theme.colors.onPrimary}
                    onPress={addItem}
                    accessibilityLabel="Agregar subtarea"
                    testID="taskDetail.addItem"
                  />
                </View>
              ) : null}
            </View>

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
