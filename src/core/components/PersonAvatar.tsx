import React from "react";
import { StyleSheet, View } from "react-native";
import { Avatar, useTheme } from "react-native-paper";
import { Image } from "expo-image";

import { initialsOf } from "@/src/core/utils/formatters";
import { RemoteImage } from "@/src/features/files/presentation/components/RemoteImage";

// El avatar de una persona (iniciales sin foto): su foto (`photo` = `fileId` guardado, o `localUri`
// si acaba de elegirla y aún no se sube) o, sin foto, sus iniciales.
export function PersonAvatar({
  name,
  photo,
  localUri,
  size = 96,
  testID,
}: {
  name: string;
  photo?: string | null;
  localUri?: string | null;
  size?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const initials = (
    <Avatar.Text size={size} label={initialsOf(name)} color={theme.colors.onPrimary} style={{ backgroundColor: theme.colors.primary }} />
  );
  if (!localUri && !photo) return <View testID={testID}>{initials}</View>;
  const frame = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.frame, frame]} testID={testID}>
      {localUri ? (
        <Image source={{ uri: localUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <RemoteImage fileRef={photo} style={StyleSheet.absoluteFill} fallback={initials} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ frame: { overflow: "hidden" } });
