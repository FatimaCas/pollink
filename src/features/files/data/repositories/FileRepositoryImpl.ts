import { guardRoble } from "@/src/core/roble/guard";
import { FilesFailure } from "../../domain/FilesFailure";
import { FileRepository, IMAGE_LIMITS, ImageToUpload } from "../../domain/repositories/FileRepository";
import { FileDataSource } from "../datasources/FileDataSource";

const MISSING = "El archivo ya no existe.";

export class FileRepositoryImpl implements FileRepository {
  constructor(private readonly source: FileDataSource) {}

  async uploadImage(image: ImageToUpload) {
    const mimeType = image.mimeType.toLowerCase();
    if (!(IMAGE_LIMITS.mimeTypes as readonly string[]).includes(mimeType)) {
      throw new FilesFailure("La imagen debe ser JPG, PNG o WebP.");
    }
    if (image.sizeBytes != null && image.sizeBytes > IMAGE_LIMITS.maxBytes) {
      throw new FilesFailure(`La imagen pesa demasiado: el máximo es ${IMAGE_LIMITS.maxBytes / (1024 * 1024)} MB.`);
    }
    return this.guard(() =>
      this.source.upload({ uri: image.uri, fileName: image.fileName, mimeType, folder: image.folder }),
    );
  }

  async getDownloadUrl(fileId: string) {
    if (!fileId) throw new FilesFailure("Falta el archivo.");
    return this.guard(() => this.source.downloadUrl(fileId), MISSING);
  }

  async remove(fileId: string) {
    if (!fileId) return;
    try {
      await this.guard(() => this.source.remove(fileId), MISSING);
    } catch (e) {
      // Un 404 al borrar es que ya no está: lo que se quería.
      if (!(e instanceof FilesFailure && e.code === "MISSING")) throw e;
    }
  }

  private guard<T>(action: () => Promise<T>, notFound?: string) {
    return guardRoble(action, (message, kind) => new FilesFailure(message, kind === "NOT_FOUND" ? "MISSING" : null), { notFound });
  }
}
