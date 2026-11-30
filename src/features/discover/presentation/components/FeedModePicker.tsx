import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Menu, Text, TouchableRipple, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { FEED_MODES, FeedMode } from "../../domain/entities/FeedMode";

// Alto de los controles de la cabecera de Descubrir (este y «Filtros»).
export const CONTROL_HEIGHT = 36;

// El «Para ti ▾» del Figma: una píldora amarilla que despliega, debajo, las
// tres formas de ver el feed; la elegida lleva una marca.
export function FeedModePicker({ mode, onSelect }: { mode: FeedMode; onSelect: (mode: FeedMode) => void }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const current = FEED_MODES.find((m) => m.value === mode)!;
  return (
    <Menu
      visible={open}
      onDismiss={() => setOpen(false)}
      anchorPosition="bottom"
      contentStyle={[styles.menu, { backgroundColor: theme.colors.surface }]}
      anchor={
        <TouchableRipple
          onPress={() => setOpen(true)}
          style={[styles.pill, { backgroundColor: theme.colors.primary }]}
          borderless
          accessibilityRole="button"
          accessibilityLabel={`Ver: ${current.label}`}
          testID={FeedModePicker.buttonKey}
        >
          <View style={styles.pillContent}>
            <Text variant="labelLarge" style={{ color: theme.colors.onPrimary }}>
              {current.label}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={theme.colors.onPrimary} />
          </View>
        </TouchableRipple>
      }
    >
      {FEED_MODES.map((m) => {
        const active = m.value === mode;
        return (
          <TouchableRipple
            key={m.value}
            onPress={() => {
              setOpen(false);
              onSelect(m.value);
            }}
            style={[styles.item, active && { backgroundColor: theme.colors.primaryContainer }]}
            accessibilityRole="menuitem"
            accessibilityState={{ selected: active }}
            testID={`${FeedModePicker.buttonKey}.${m.value}`}
          >
            <View style={styles.itemContent}>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSurface }}>
                {m.label}
              </Text>
              {active ? <MaterialCommunityIcons name="check" size={18} color={theme.colors.onSurface} /> : null}
            </View>
          </TouchableRipple>
        );
      })}
    </Menu>
  );
}

FeedModePicker.buttonKey = "discover.mode";

const styles = StyleSheet.create({
  pill: { height: CONTROL_HEIGHT, justifyContent: "center", borderRadius: radius.full, paddingHorizontal: spacing.lg },
  pillContent: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  menu: { borderRadius: radius.md, paddingVertical: spacing.xs, marginTop: spacing.xs },
  item: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minWidth: 180 },
  itemContent: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.lg },
});
