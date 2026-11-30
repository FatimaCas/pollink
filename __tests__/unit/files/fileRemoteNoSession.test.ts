import { RobleClient } from "@/src/core/roble/RobleClient";
import { FileRemoteDataSource } from "@/src/features/files/data/datasources/FileRemoteDataSource";

function setup(isLoggedIn: boolean) {
  const getDownloadUrl = jest.fn().mockResolvedValue({ downloadUrl: "https://x/f" });
  const client = new RobleClient({ db: { isLoggedIn, files: { getDownloadUrl } } as never });
  return { source: new FileRemoteDataSource(client), getDownloadUrl };
}

test("sin sesión no pide el enlace al bucket (evita el 401)", async () => {
  const { source, getDownloadUrl } = setup(false);
  await expect(source.downloadUrl("f1")).rejects.toThrow("Sin sesión");
  expect(getDownloadUrl).not.toHaveBeenCalled();
});

test("con sesión pide el enlace", async () => {
  const { source } = setup(true);
  await expect(source.downloadUrl("f1")).resolves.toBe("https://x/f");
});
