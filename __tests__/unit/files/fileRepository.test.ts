import { RobleApiHttpException } from "roble-client";
import { DummyData } from "@/src/core/data/dummyData";
import { FileDataSource } from "@/src/features/files/data/datasources/FileDataSource";
import { FileInMemoryDataSource } from "@/src/features/files/data/datasources/FileInMemoryDataSource";
import { FileRepositoryImpl } from "@/src/features/files/data/repositories/FileRepositoryImpl";
import { FilesFailure } from "@/src/features/files/domain/FilesFailure";
import { IMAGE_LIMITS } from "@/src/features/files/domain/repositories/FileRepository";

const photo = { uri: "blob:foto-1", fileName: "foto.jpg", mimeType: "image/jpeg", sizeBytes: 1000, folder: "projects" };

function setup() {
  const repo = new FileRepositoryImpl(new FileInMemoryDataSource(new DummyData({ latencyMs: 0 })));
  return { repo };
}

test("sube una imagen y su fileId da de vuelta el enlace", async () => {
  const { repo } = setup();
  const fileId = await repo.uploadImage(photo);
  expect(fileId).toBeTruthy();
  expect(await repo.getDownloadUrl(fileId)).toBe("blob:foto-1");
});

test("rechaza lo que no es JPG, PNG o WebP", async () => {
  const { repo } = setup();
  await expect(repo.uploadImage({ ...photo, mimeType: "application/pdf" })).rejects.toThrow(FilesFailure);
  await expect(repo.uploadImage({ ...photo, mimeType: "image/gif" })).rejects.toThrow("JPG, PNG o WebP");
});

test("acepta el tipo sin importar mayúsculas", async () => {
  const { repo } = setup();
  await expect(repo.uploadImage({ ...photo, mimeType: "IMAGE/PNG" })).resolves.toBeTruthy();
});

test("rechaza una imagen que pasa del tamaño máximo, y deja pasar la que no informa tamaño", async () => {
  const { repo } = setup();
  await expect(repo.uploadImage({ ...photo, sizeBytes: IMAGE_LIMITS.maxBytes + 1 })).rejects.toThrow("pesa demasiado");
  await expect(repo.uploadImage({ ...photo, sizeBytes: IMAGE_LIMITS.maxBytes })).resolves.toBeTruthy();
  await expect(repo.uploadImage({ ...photo, sizeBytes: null })).resolves.toBeTruthy();
});

test("pedir el enlace de un archivo que no existe falla con FilesFailure", async () => {
  const { repo } = setup();
  await expect(repo.getDownloadUrl("nada")).rejects.toThrow(FilesFailure);
  await expect(repo.getDownloadUrl("")).rejects.toThrow("Falta el archivo");
});

test("borrar quita el archivo, y borrar uno ausente o vacío no falla", async () => {
  const { repo } = setup();
  const fileId = await repo.uploadImage(photo);
  await repo.remove(fileId);
  await expect(repo.getDownloadUrl(fileId)).rejects.toThrow(FilesFailure);
  await expect(repo.remove(fileId)).resolves.toBeUndefined();
  await expect(repo.remove("")).resolves.toBeUndefined();
});

describe("errores del servidor", () => {
  const failing = (status: number): FileDataSource => ({
    upload: async () => {
      throw new RobleApiHttpException(status, "no");
    },
    downloadUrl: async () => {
      throw new RobleApiHttpException(status, "no");
    },
    remove: async () => {
      throw new RobleApiHttpException(status, "no");
    },
  });

  test("un 404 al pedir el enlace dice que el archivo ya no existe", async () => {
    const repo = new FileRepositoryImpl(failing(404));
    await expect(repo.getDownloadUrl("x")).rejects.toThrow("El archivo ya no existe.");
  });

  test("un 404 al borrar no es error; un 403 sí, como FilesFailure", async () => {
    await expect(new FileRepositoryImpl(failing(404)).remove("x")).resolves.toBeUndefined();
    await expect(new FileRepositoryImpl(failing(403)).remove("x")).rejects.toThrow(FilesFailure);
  });

  test("un fallo al subir llega como FilesFailure", async () => {
    await expect(new FileRepositoryImpl(failing(500)).uploadImage(photo)).rejects.toThrow(FilesFailure);
  });
});
