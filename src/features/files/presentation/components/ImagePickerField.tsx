import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Text, TouchableRipple, useTheme } from "react-native-paper";

import { radius, spacing } from "@/src/theme/tokens";
import { RemoteImage } from "@/src/core/components/RemoteImage";

// Campo de foto: muestra la elegida (`localUri`, aún sin subir) o la guardada
// (`savedRef`, un `fileId`), y deja elegir otra o quitarla.
export function ImagePickerField({
  label = "Foto del proyecto",
  localUri,
  savedRef,
  onPick,
  onRemove,
  disabled,
  testID,
}: {
  label?: string;
  localUri: string | null;
  savedRef: string | null;
  onPick: () => void;
  onRemove: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const hasImage = localUri !== null || savedRef !== null;
  const empty = (
    <View style={styles.empty}>
      <MaterialCommunityIcons name="image-plus" size={32} color={theme.colors.onSurfaceVariant} />
    </View>
  );
  return (
    <View style={styles.root}>
      <Text variant="labelLarge">{label}</Text>
      <TouchableRipple
        onPress={onPick}
        disabled={disabled}
        borderless
        style={[styles.box, { backgroundColor: theme.colors.surfaceVariant }]}
        accessibilityRole="button"
        accessibilityLabel={hasImage ? "Cambiar foto" : "Elegir foto"}
        testID={testID}
      >
        <View style={styles.fill}>
          {localUri ? (
            <Image source={{ uri: localUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <RemoteImage fileRef={savedRef} style={StyleSheet.absoluteFill} fallback={empty} />
          )}
        </View>
      </TouchableRipple>
      {hasImage ? (
        <Button compact onPress={onRemove} disabled={disabled} style={styles.remove} testID={testID ? `${testID}.remove` : undefined}>
          Quitar foto
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  box: { aspectRatio: 4 / 3, borderRadius: radius.md, overflow: "hidden" },
  fill: { flex: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center" },
  remove: { alignSelf: "flex-start" },
});
