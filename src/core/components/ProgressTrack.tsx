import React from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "react-native-paper";

// Una barra de avance (0–1) hecha con dos `View`. La `ProgressBar` de Paper no
// respeta `flex: 1` en la web y anima al montarse; esta mide lo que su padre y
// pinta el avance tal cual.
export function ProgressTrack({
  progress,
  color,
  height = 6,
  testID,
}: {
  progress: number;
  // Color del avance; por defecto, el primario.
  color?: string;
  height?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const fraction = Math.min(1, Math.max(0, progress));
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: theme.colors.surfaceVariant }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      testID={testID}
    >
      <View style={{ width: `${fraction * 100}%`, height, borderRadius: height / 2, backgroundColor: color ?? theme.colors.primary }} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexGrow: 1, overflow: "hidden" },
});
