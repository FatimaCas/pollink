import { RobleClient } from "@/src/core/roble/RobleClient";
import { FileRemoteDataSource } from "@/src/features/files/data/datasources/FileRemoteDataSource";

test("sube los bytes de la imagen (Uint8Array), no un Blob", async () => {
  const bytes = new Uint8Array([1, 2, 3, 4, 5]);
  const original = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    arrayBuffer: async () => bytes.buffer,
    blob: async () => {
      throw new Error("no debe usar blob()");
    },
  }) as never;
  const upload = jest.fn().mockResolvedValue({ fileId: "f1" });
  const client = new RobleClient({ db: { isLoggedIn: true, files: { upload } } as never });
  try {
    const id = await new FileRemoteDataSource(client).upload({ uri: "file:///a.jpg", fileName: "a.jpg", mimeType: "image/jpeg" });
    expect(id).toBe("f1");
    const sent = upload.mock.calls[0][0].data;
    expect(sent).toBeInstanceOf(Uint8Array);
    expect(Array.from(sent)).toEqual([1, 2, 3, 4, 5]);
  } finally {
    global.fetch = original;
  }
});
