import { cleanRef, isDirectUrl } from "@/src/features/files/domain/fileRef";
import { FileRepository } from "@/src/features/files/domain/repositories/FileRepository";
import { resolveFileUrl, URL_TTL_MS } from "@/src/features/files/presentation/hooks/useFileUrl";

function fakeRepo() {
  let n = 0;
  const getDownloadUrl = jest.fn(async (id: string) => `https://bucket/${id}?firma=${++n}`);
  return { repo: { getDownloadUrl } as unknown as FileRepository, getDownloadUrl };
}

test("fileRef distingue un enlace directo de un fileId", () => {
  expect(isDirectUrl("https://x/y.png")).toBe(true);
  expect(isDirectUrl("blob:abc")).toBe(true);
  expect(isDirectUrl("data:image/png;base64,AAA")).toBe(true);
  expect(isDirectUrl("3f2a-uuid")).toBe(false);
  expect(cleanRef("  ")).toBeNull();
  expect(cleanRef(null)).toBeNull();
  expect(cleanRef(" id ")).toBe("id");
});

test("un enlace directo no se pide a Roble", async () => {
  const { repo, getDownloadUrl } = fakeRepo();
  expect(await resolveFileUrl(repo, "https://x/y.png")).toBe("https://x/y.png");
  expect(getDownloadUrl).not.toHaveBeenCalled();
});

test("reusa el enlace mientras es vigente y pide otro cuando vence", async () => {
  const { repo, getDownloadUrl } = fakeRepo();
  let now = 1_000;
  const first = await resolveFileUrl(repo, "f1", () => now);
  now += URL_TTL_MS - 1;
  expect(await resolveFileUrl(repo, "f1", () => now)).toBe(first);
  expect(getDownloadUrl).toHaveBeenCalledTimes(1);
  now += 2;
  expect(await resolveFileUrl(repo, "f1", () => now)).not.toBe(first);
  expect(getDownloadUrl).toHaveBeenCalledTimes(2);
});

test("varias pintadas a la vez piden un solo enlace", async () => {
  const { repo, getDownloadUrl } = fakeRepo();
  const [a, b] = await Promise.all([resolveFileUrl(repo, "f2"), resolveFileUrl(repo, "f2")]);
  expect(a).toBe(b);
  expect(getDownloadUrl).toHaveBeenCalledTimes(1);
});

test("force pide uno nuevo aunque el enlace sea vigente", async () => {
  const { repo, getDownloadUrl } = fakeRepo();
  const a = await resolveFileUrl(repo, "f3");
  const b = await resolveFileUrl(repo, "f3", Date.now, true);
  expect(b).not.toBe(a);
  expect(getDownloadUrl).toHaveBeenCalledTimes(2);
});

test("un fallo no queda en el caché: el siguiente intento vuelve a pedir", async () => {
  const getDownloadUrl = jest.fn().mockRejectedValueOnce(new Error("red")).mockResolvedValueOnce("https://ok");
  const repo = { getDownloadUrl } as unknown as FileRepository;
  await expect(resolveFileUrl(repo, "f4")).rejects.toThrow("red");
  expect(await resolveFileUrl(repo, "f4")).toBe("https://ok");
});
