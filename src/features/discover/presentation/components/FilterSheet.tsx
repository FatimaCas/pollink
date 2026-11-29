import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Chip, HelperText, Switch, Text, useTheme } from "react-native-paper";

import { BottomSheet } from "@/src/core/components/BottomSheet";
import { spacing } from "@/src/theme/tokens";
import { FilterOption, ProjectFilter } from "../../domain/entities/ProjectFilter";
import { useFilterSheetViewModel } from "../viewmodels/useFilterSheetViewModel";

// La hoja de filtros (spec 04 §4.2, ampliada): arriba los filtros puestos, que
// se quitan de uno en uno; debajo, las carreras y las habilidades (que dependen
// de las carreras elegidas) como chips que se marcan y desmarcan, varios a la
// vez, y «solo abiertos». El botón primario dice cuántos proyectos dará antes de
// aplicar; cerrar la hoja descarta el borrador y «Limpiar» no la cierra.
export function FilterSheet({
  visible,
  applied,
  text = "",
  onApply,
  onDismiss,
}: {
  visible: boolean;
  applied: ProjectFilter;
  // Lo escrito en la búsqueda: el número de «Ver N proyectos» lo tiene en cuenta.
  text?: string;
  onApply: (filter: ProjectFilter) => void;
  onDismiss: () => void;
}) {
  return (
    <BottomSheet visible={visible} onDismiss={onDismiss}>
      {visible ? <SheetBody applied={applied} text={text} onApply={onApply} /> : null}
    </BottomSheet>
  );
}

function SheetBody({ applied, text, onApply }: { applied: ProjectFilter; text: string; onApply: (filter: ProjectFilter) => void }) {
  const theme = useTheme();
  const vm = useFilterSheetViewModel(applied, text);
  const none = vm.resultCount === 0;

  return (
    <>
      <View style={styles.header}>
        <Text variant="titleLarge">Filtros</Text>
        <Button compact onPress={vm.clear} disabled={vm.active.length === 0} textColor={theme.colors.onSurface} testID={FilterSheet.clearKey}>
          Limpiar
        </Button>
      </View>

      {vm.active.length > 0 ? (
        <View style={styles.section} testID={FilterSheet.activeKey}>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            {vm.active.length === 1 ? "1 filtro activo" : `${vm.active.length} filtros activos`}
          </Text>
          <View style={styles.chips}>
            {vm.active.map((f) => (
              <Chip
                key={`${f.kind}.${f.key}`}
                compact
                onClose={() => vm.remove(f)}
                closeIconAccessibilityLabel={`Quitar filtro ${f.label}`}
                style={{ backgroundColor: theme.colors.primaryContainer }}
                textStyle={{ color: theme.colors.onPrimaryContainer }}
                testID={`${FilterSheet.activeKey}.${f.kind}.${f.key}`}
              >
                {f.label}
              </Chip>
            ))}
          </View>
        </View>
      ) : null}

      <OptionGroup
        title="Carreras"
        options={vm.options.careers}
        selected={vm.draft.careers}
        onToggle={vm.toggleCareer}
        emptyText="No hay carreras para elegir."
        testID={FilterSheet.careerKey}
      />
      <OptionGroup
        title="Habilidades"
        options={vm.options.skills}
        selected={vm.draft.skills}
        onToggle={vm.toggleSkill}
        emptyText="Ninguna habilidad con estas carreras."
        testID={FilterSheet.skillKey}
      />

      <View style={styles.switchRow}>
        <Text variant="bodyLarge">Solo abiertos</Text>
        <Switch value={vm.draft.onlyOpen} onValueChange={vm.setOnlyOpen} testID={FilterSheet.openOnlyKey} accessibilityLabel="Solo abiertos" />
      </View>
      {vm.error ? <HelperText type="error">{vm.error}</HelperText> : null}
      <Button mode="contained" onPress={() => onApply(vm.draft)} disabled={none} contentStyle={styles.cta} testID={FilterSheet.applyKey}>
        {vm.resultCount == null ? "Ver proyectos" : none ? "Sin proyectos" : vm.resultCount === 1 ? "Ver 1 proyecto" : `Ver ${vm.resultCount} proyectos`}
      </Button>
    </>
  );
}

// Un grupo de opciones que se marcan y desmarcan, con cuántos proyectos tiene cada una.
function OptionGroup({
  title,
  options,
  selected,
  onToggle,
  emptyText,
  testID,
}: {
  title: string;
  options: FilterOption[];
  selected: readonly string[];
  onToggle: (key: string) => void;
  emptyText: string;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section} testID={testID}>
      <Text variant="titleSmall">{title}</Text>
      {options.length === 0 ? (
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {emptyText}
        </Text>
      ) : (
        <View style={styles.chips}>
          {options.map((o) => {
            const on = selected.includes(o.key);
            return (
              <Chip
                key={o.key}
                compact
                mode={on ? "flat" : "outlined"}
                selected={on}
                showSelectedCheck
                onPress={() => onToggle(o.key)}
                style={on ? { backgroundColor: theme.colors.primary } : { borderColor: theme.colors.outlineVariant }}
                textStyle={{ color: on ? theme.colors.onPrimary : theme.colors.onSurface }}
                accessibilityState={{ selected: on }}
                testID={`${testID}.${o.key}`}
              >
                {`${o.label} (${o.count})`}
              </Chip>
            );
          })}
        </View>
      )}
    </View>
  );
}

FilterSheet.careerKey = "discover.filters.career";
FilterSheet.skillKey = "discover.filters.skill";
FilterSheet.activeKey = "discover.filters.active";
FilterSheet.clearKey = "discover.filters.clear";
FilterSheet.openOnlyKey = "discover.filters.onlyOpen";
FilterSheet.applyKey = "discover.filters.apply";

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  section: { gap: spacing.sm, marginBottom: spacing.lg },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  cta: { height: 48 },
});
