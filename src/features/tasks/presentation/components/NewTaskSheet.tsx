import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, IconButton, Text, TextInput, useTheme } from "react-native-paper";

import { BottomSheet } from "@/src/core/components/BottomSheet";
import { DayPickerModal } from "@/src/core/components/DayPickerModal";
import { systemClock } from "@/src/core/utils/clock";
import { radius, spacing } from "@/src/theme/tokens";
import { TaskDeadline } from "../../domain/entities/TaskDeadline";

// La hoja para crear una tarea (el diálogo «Crear tarea» de Imker): nombre,
// descripción opcional y fecha límite opcional elegida en el calendario. La hoja
// solo se cierra cuando la tarea se creó.
export function NewTaskSheet({
  visible,
  creating,
  onDismiss,
  onSubmit,
}: {
  visible: boolean;
  creating: boolean;
  onDismiss: () => void;
  onSubmit: (values: { title: string; description: string; deadlineDay: Date | null }) => Promise<boolean>;
}) {
  const theme = useTheme();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [day, setDay] = useState<Date | null>(null);
  const [showError, setShowError] = useState(false);
  const [picking, setPicking] = useState(false);

  // Cancelar o tocar fuera descarta lo escrito, como el diálogo de Imker.
  const close = () => {
    setTitle("");
    setDescription("");
    setDay(null);
    setShowError(false);
    onDismiss();
  };

  const submit = async () => {
    if (title.trim() === "") {
      setShowError(true);
      return;
    }
    if (await onSubmit({ title, description, deadlineDay: day })) {
      close();
    }
  };

  return (
    <BottomSheet visible={visible} onDismiss={close}>
      <View style={styles.heading}>
        <View style={[styles.headingIcon, { backgroundColor: theme.colors.primary }]}>
          <MaterialCommunityIcons name="clipboard-plus-outline" size={22} color={theme.colors.onPrimary} />
        </View>
        <View style={styles.headingText}>
          <Text variant="titleLarge" style={styles.bold}>
            Nueva tarea
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Nace pendiente y sin responsable: cualquiera del equipo puede reservarla.
          </Text>
        </View>
      </View>
      <View style={styles.fields}>
        <TextInput
          mode="outlined"
          label="Nombre de la tarea"
          value={title}
          onChangeText={setTitle}
          error={showError && title.trim() === ""}
          testID="newTask.title"
        />
        {showError && title.trim() === "" ? <Text variant="bodySmall" style={{ color: theme.colors.error }}>Escribe un nombre</Text> : null}
        <TextInput
          mode="outlined"
          label="Descripción (opcional)"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          testID="newTask.description"
        />
        <View style={styles.deadlineRow}>
          <Button
            mode="outlined"
            textColor={theme.colors.onSurface}
            icon={() => (
              <MaterialCommunityIcons
                name="calendar-outline"
                size={20}
                color={theme.colors.onSurface}
                importantForAccessibility="no"
                accessibilityElementsHidden
              />
            )}
            style={styles.deadlineButton}
            onPress={() => setPicking(true)}
            testID="newTask.deadline"
          >
            {day ? `Límite: ${TaskDeadline.formatDay(day)}` : "Fecha límite (opcional)"}
          </Button>
          {day ? (
            <IconButton icon="close" onPress={() => setDay(null)} accessibilityLabel="Quitar fecha límite" testID="newTask.deadline.clear" />
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button textColor={theme.colors.onSurface} onPress={close}>
            Cancelar
          </Button>
          <Button mode="contained" icon="check" onPress={submit} loading={creating} disabled={creating} testID="newTask.submit">
            Crear tarea
          </Button>
        </View>
      </View>
      <DayPickerModal
        visible={picking}
        initial={day}
        minDay={systemClock()}
        onDismiss={() => setPicking(false)}
        onConfirm={(picked) => {
          setDay(picked);
          setPicking(false);
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg },
  headingIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  headingText: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  fields: { gap: spacing.md },
  deadlineRow: { flexDirection: "row", alignItems: "center" },
  deadlineButton: { flex: 1 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm },
});
