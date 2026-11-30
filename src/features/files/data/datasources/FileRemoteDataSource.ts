import { RobleClient } from "@/src/core/roble/RobleClient";
import { FileDataSource } from "./FileDataSource";

// Habla con el bucket del proyecto de Roble (`db.files`). Los bytes van directo
// al bucket con una URL firmada. No decide nada y deja subir las excepciones.
export class FileRemoteDataSource implements FileDataSource {
  constructor(private readonly client: RobleClient) {}

  async upload({ uri, fileName, mimeType, folder }: { uri: string; fileName: string; mimeType: string; folder?: string }) {
    // Se suben los bytes, no un Blob: en React Native el `fetch` del PUT no
    // serializa su Blob y al bucket llegaban ~14 bytes de texto, no la foto.
    const data = new Uint8Array(await (await fetch(uri)).arrayBuffer());
    const { fileId } = await this.client.db.files.upload({ fileName, mimeType, data, folder });
    return fileId;
  }

  async downloadUrl(fileId: string) {
    const { downloadUrl } = await this.client.db.files.getDownloadUrl(fileId);
    return downloadUrl;
  }

  async remove(fileId: string) {
    await this.client.db.files.remove(fileId);
  }
}
