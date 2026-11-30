import { RobleClient } from "@/src/core/roble/RobleClient";
import { FileDataSource } from "./FileDataSource";

// Habla con el bucket del proyecto de Roble (`db.files`). Los bytes van directo
// al bucket con una URL firmada. No decide nada y deja subir las excepciones.
export class FileRemoteDataSource implements FileDataSource {
  constructor(private readonly client: RobleClient) {}

  async upload({ uri, fileName, mimeType, folder }: { uri: string; fileName: string; mimeType: string; folder?: string }) {
    // `fetch` de una `uri` local da un Blob tanto en React Native como en la web.
    const data = await (await fetch(uri)).blob();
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
