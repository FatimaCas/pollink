import * as ImagePicker from "expo-image-picker";

import { ImageToUpload } from "../domain/repositories/FileRepository";

// Abre la galería y devuelve la imagen elegida, o `null` si se cancela. No pide
// permisos: el selector del sistema da acceso solo a lo que la persona escoge.
export async function pickImage(folder: string, aspect: [number, number] = [16, 9]): Promise<ImageToUpload | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect,
    quality: 0.8,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  const mimeType = asset.mimeType ?? "image/jpeg";
  const ext = mimeType.split("/")[1] ?? "jpg";
  return {
    uri: asset.uri,
    fileName: asset.fileName ?? `foto.${ext}`,
    mimeType,
    sizeBytes: asset.fileSize ?? null,
    folder,
  };
}
