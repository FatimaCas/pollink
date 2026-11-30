import { Image, ImageStyle } from "expo-image";
import React, { useRef } from "react";
import { StyleProp } from "react-native";

import { isDirectUrl } from "@/src/core/utils/fileRef";
import { useFileUrl } from "@/src/core/hooks/useFileUrl";

// Una imagen guardada en el bucket (`ref` = `fileId`). Pide el enlace al
// mostrarla y, si la descarga falla porque venció, pide otro una vez. El caché
// de disco va por `fileId` y no por enlace: el enlace cambia cada vez, y así la
// imagen no se vuelve a bajar.
//
// Sin `ref`, o mientras llega el enlace, pinta `fallback`.
export function RemoteImage({
  fileRef,
  style,
  fallback = null,
  testID,
}: {
  fileRef: string | null | undefined;
  style?: StyleProp<ImageStyle>;
  fallback?: React.ReactNode;
  testID?: string;
}) {
  const { url, refresh } = useFileUrl(fileRef);
  const retried = useRef<string | null>(null);

  if (!url || !fileRef) return <>{fallback}</>;
  return (
    <Image
      source={{ uri: url, cacheKey: isDirectUrl(fileRef) ? undefined : fileRef }}
      style={style}
      contentFit="cover"
      transition={150}
      onError={() => {
        // Un solo reintento por archivo: si falla otra vez, no es el enlace.
        if (retried.current === fileRef) return;
        retried.current = fileRef;
        refresh();
      }}
      testID={testID}
    />
  );
}
