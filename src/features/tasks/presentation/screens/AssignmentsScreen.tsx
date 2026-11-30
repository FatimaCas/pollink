import { useNavigation } from "@react-navigation/native";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Button, Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { ConfirmDialog, ConfirmRequest } from "@/src/core/components/ConfirmDialog";
import { EmptyState } from "@/src/core/components/EmptyState";
import { PersonAvatar } from "@/src/core/components/PersonAvatar";
import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";
import { ProgressTrack } from "@/src/core/components/ProgressTrack";
import { radius, spacing } from "@/src/theme/tokens";
import { ProjectTask } from "../../domain/entities/ProjectTask";
import { TaskRow } from "../components/TaskRow";
import { useAssignmentsViewModel } from "../viewmodels/useAssignmentsViewModel";

// «Asignaciones» de un proyecto: «Mis tareas» arriba y una tarjeta por miembro
// con su avance y lo que tiene en curso y terminado. El creador puede asignar
// una tarea pendiente en dos pasos: elige la tarea, elige a la persona y
// confirma. Tocar una tarea abre su detalle. Sin diseño en Figma: sigue las
// tarjetas y los colores de estado del tablero.
export function AssignmentsTab({ projectId }: { projectId: string }) {
  const theme = useTheme();
  const navigation = useNavigation();
  const vm = useAssignmentsViewModel(projectId);
  // Al volver del detalle de una tarea (que se pudo terminar o reasignar allá)
  // las asignaciones cambiaron: se releen. Antes quedaban viejas.
  useRefreshOnFocus(vm.reload);
  // El paso del flujo de asignar: nada, elegir tarea o elegir persona.
  const [picking, setPicking] = useState<"task" | ProjectTask | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  if (vm.loading) return <ActivityIndicator style={styles.center} testID="assignments.loading" />;

  if (vm.error && vm.members.length === 0) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar las asignaciones"
        message={vm.error}
        action={<Button textColor={theme.colors.onSurface} onPress={vm.reload}>Reintentar</Button>}
      />
    );
  }

  const confirmAssign = (task: ProjectTask, assigneeId: string) =>
    setConfirming({
      title: "Asignar tarea",
      message: `¿Asignar «${task.title}» a ${vm.nameOf(assigneeId)}?`,
      confirmLabel: "Asignar",
      run: () => vm.assign(task, assigneeId),
      after: () => setPicking(null),
    });

  const open = (task: ProjectTask) => navigation.navigate("TaskDetail", { projectId, taskId: task.id });
  const muted = { color: theme.colors.onSurfaceVariant };
  const cardStyle = [styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }];

  const taskList = (tasks: ProjectTask[], empty: string, id: string) =>
    tasks.length === 0 ? (
      <Text variant="bodySmall" style={muted}>
        {empty}
      </Text>
    ) : (
      <View style={styles.rows}>
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} onPress={() => open(t)} testID={`assignments.${id}.${t.id}`} />
        ))}
      </View>
    );

  const myDoing = vm.mine?.doing ?? [];

  // Lo de arriba (asignar, «Mis tareas», título del equipo) es la cabecera de la
  // lista: lo que crece con el equipo son las tarjetas de miembros, que van como
  // filas virtualizadas.
  const header = (
    <View style={styles.header}>
      {vm.canAssign ? (
        picking === null ? (
          <View style={[cardStyle, styles.assignCard]}>
            <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
              <Icon source="account-arrow-right-outline" size={22} color={theme.colors.onPrimary} />
            </View>
            <View style={styles.flex}>
              <Text variant="titleSmall" style={styles.bold}>
                Reparte el trabajo
              </Text>
              <Text variant="bodySmall" style={muted}>
                {vm.pending.length === 1 ? "1 tarea pendiente sin responsable." : `${vm.pending.length} tareas pendientes sin responsable.`}
              </Text>
            </View>
            <Button mode="contained" compact onPress={() => setPicking("task")} testID="assignments.assign">
              Asignar tarea
            </Button>
          </View>
        ) : (
          <View style={[cardStyle, styles.block, { borderColor: theme.colors.primary }]} testID="assignments.picker">
            <Text variant="labelMedium" style={muted}>
              Paso {picking === "task" ? "1" : "2"} de 2
            </Text>
            <Text variant="titleMedium" style={styles.bold}>
              {picking === "task" ? "¿Qué tarea?" : `¿Quién hace «${picking.title}»?`}
            </Text>
            {picking === "task" ? (
              vm.pending.length === 0 ? (
                <Text variant="bodyMedium" style={muted}>
                  No hay tareas pendientes sin responsable.
                </Text>
              ) : (
                <View style={styles.rows}>
                  {vm.pending.map((t) => (
                    <TaskRow key={t.id} task={t} onPress={() => setPicking(t)} testID={`assignments.pick.${t.id}`} />
                  ))}
                </View>
              )
            ) : (
              <View style={styles.rows}>
                {vm.members.map((m) => {
                  const name = vm.nameOf(m.userId);
                  return (
                    <TouchableRipple
                      key={m.userId}
                      onPress={() => confirmAssign(picking, m.userId)}
                      accessibilityRole="button"
                      accessibilityLabel={name}
                      style={[styles.personPick, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.background }]}
                      testID={`assignments.to.${m.userId}`}
                    >
                      <View style={styles.personRow}>
                        <PersonAvatar name={name} photo={vm.photoOf(m.userId)} size={32} />
                        <Text variant="bodyLarge" style={styles.flex} numberOfLines={1}>
                          {name}
                        </Text>
                        <Icon source="chevron-right" size={18} color={theme.colors.onSurfaceVariant} />
                      </View>
                    </TouchableRipple>
                  );
                })}
              </View>
            )}
            <View style={styles.pickerActions}>
              {picking !== "task" ? (
                <Button icon="arrow-left" textColor={theme.colors.onSurface} onPress={() => setPicking("task")}>
                  Otra tarea
                </Button>
              ) : null}
              <Button onPress={() => setPicking(null)} textColor={theme.colors.onSurface} testID="assignments.cancel">
                Cancelar
              </Button>
            </View>
          </View>
        )
      ) : null}

      <View style={[cardStyle, styles.block]} testID="assignments.mine">
        <View style={styles.sectionHeader}>
          <Icon source="account-check-outline" size={20} color={theme.colors.onSurface} />
          <Text variant="titleMedium" style={[styles.bold, styles.flex]}>
            Mis tareas
          </Text>
          <View style={[styles.count, { backgroundColor: theme.colors.primaryContainer }]}>
            <Text variant="labelMedium" style={{ color: theme.colors.onPrimaryContainer }}>
              {myDoing.length} en curso
            </Text>
          </View>
        </View>
        {taskList(myDoing, "No tienes tareas en curso.", "mine")}
      </View>

      {vm.sections.length > 0 ? (
        <Text variant="titleMedium" style={[styles.bold, styles.teamTitle]}>
          Equipo
        </Text>
      ) : null}
    </View>
  );

  const renderSection = ({ item: { member, doing, done } }: { item: (typeof vm.sections)[number] }) => {
        const name = vm.nameOf(member.userId);
      const total = doing.length + done.length;
      return (
        <View key={member.userId} style={[cardStyle, styles.block]} testID={`assignments.section.${member.userId}`}>
          <View style={styles.personRow}>
            <PersonAvatar name={name} photo={vm.photoOf(member.userId)} size={40} />
            <View style={styles.flex}>
              <Text variant="titleMedium" style={styles.bold} numberOfLines={1} testID={`assignments.person.${member.userId}.name`}>
                {name}
              </Text>
              <Text variant="bodySmall" style={muted}>
                {doing.length} en curso · {done.length} terminada{done.length === 1 ? "" : "s"}
              </Text>
            </View>
          </View>
          {total > 0 ? <ProgressTrack progress={done.length / total} color={theme.colors.onSurface} /> : null}

          <Text variant="labelLarge" style={[styles.subheading, muted]}>
            EN CURSO
          </Text>
          {taskList(doing, "Nada en curso.", `doing.${member.userId}`)}
          <Text variant="labelLarge" style={[styles.subheading, muted]}>
            TERMINADAS
          </Text>
          {taskList(done, "Nada terminado.", `done.${member.userId}`)}
        </View>
      );
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={vm.sections}
        keyExtractor={(section) => section.member.userId}
        renderItem={renderSection}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        testID="assignments.screen"
      />
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} testID="assignments.confirm" />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { marginTop: spacing.xl },
  list: { padding: spacing.gutter, gap: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.md },
  card: { borderWidth: 1, borderRadius: radius.md, padding: spacing.lg },
  assignCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  badge: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  block: { gap: spacing.sm },
  rows: { gap: spacing.sm },
  flex: { flex: 1 },
  bold: { fontWeight: "700" },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  count: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  teamTitle: { marginTop: spacing.sm },
  personRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  personPick: { borderWidth: 1, borderRadius: radius.sm + 3, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, overflow: "hidden" },
  subheading: { marginTop: spacing.xs, letterSpacing: 0.5 },
  pickerActions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm },
});
