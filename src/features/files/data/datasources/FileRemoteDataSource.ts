import { File } from "expo-file-system";
import { Platform } from "react-native";

import { RobleClient } from "@/src/core/roble/RobleClient";
import { FileDataSource } from "./FileDataSource";

// Los bytes de la imagen elegida, no un Blob: en React Native el `fetch` del PUT
// no serializa su Blob. En nativo, `fetch(file://…)` no lee el archivo y
// devuelve el texto «File not found» (que se subía como si fuera la foto), así
// que se lee con `expo-file-system`. En la web la `uri` es un `blob:` y `fetch`
// sí la lee.
async function readBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS !== "web") return new Uint8Array(await new File(uri).arrayBuffer());
  const res = await fetch(uri);
  if (!res.ok) throw new Error("No se pudo leer la imagen elegida.");
  return new Uint8Array(await res.arrayBuffer());
}

// Habla con el bucket del proyecto de Roble (`db.files`). Los bytes van directo
// al bucket con una URL firmada. No decide nada y deja subir las excepciones.
export class FileRemoteDataSource implements FileDataSource {
  constructor(private readonly client: RobleClient) {}

  async upload({ uri, fileName, mimeType, folder }: { uri: string; fileName: string; mimeType: string; folder?: string }) {
    const data = await readBytes(uri);
    if (data.byteLength === 0) throw new Error("La imagen elegida está vacía.");
    const { fileId } = await this.client.db.files.upload({ fileName, mimeType, data, folder });
    return fileId;
  }

  async downloadUrl(fileId: string) {
    // El bucket no es público: sin sesión daría 401. Se evita la petición y la
    // imagen cae a su `fallback`.
    if (!this.client.db.isLoggedIn) throw new Error("Sin sesión: el archivo requiere cuenta.");
    const { downloadUrl } = await this.client.db.files.getDownloadUrl(fileId);
    return downloadUrl;
  }

  async remove(fileId: string) {
    await this.client.db.files.remove(fileId);
  }
}
