import { RobleApiHttpException } from "roble-client";

import { DummyData } from "@/src/core/data/dummyData";
import { FileDataSource } from "./FileDataSource";

// El bucket en memoria: no sube nada, recuerda la `uri` local y la devuelve como
// «enlace». Sirve para la app en modo local y para la web de diseño, donde no
// hay Roble.
export class FileInMemoryDataSource implements FileDataSource {
  private readonly files = new Map<string, string>();

  constructor(private readonly data: DummyData) {}

  async upload({ uri }: { uri: string }) {
    await this.data.delay();
    const fileId = this.data.nextId("file");
    this.files.set(fileId, uri);
    return fileId;
  }

  async downloadUrl(fileId: string) {
    await this.data.delay();
    const uri = this.files.get(fileId);
    // Igual que Roble: un archivo que no existe es un 404.
    if (!uri) throw new RobleApiHttpException(404, "El archivo no existe.");
    return uri;
  }

  async remove(fileId: string) {
    await this.data.delay();
    this.files.delete(fileId);
  }
}
