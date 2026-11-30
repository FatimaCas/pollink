import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { FileRepository } from "@/src/features/files/domain/repositories/FileRepository";
import { pickImage } from "@/src/features/files/presentation/pickImage";
import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { ProfileUpdate } from "@/src/features/profile/domain/entities/ProfileUpdate";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { useEditProfileViewModel } from "@/src/features/profile/presentation/viewmodels/useEditProfileViewModel";
import { fake } from "../../support/fake";
import { profile } from "../../support/profileFixtures";

const mockShow = jest.fn();
jest.mock("@/src/features/files/presentation/pickImage", () => ({ pickImage: jest.fn() }));
jest.mock("@/src/core/feedback/SnackbarProvider", () => ({ useSnackbar: () => mockShow }));

function render(repo: Partial<ProfileRepository> = {}, files: Partial<FileRepository> = {}) {
  const saved: ProfileUpdate[] = [];
  const container = new Container().register(TOKENS.FileRepo, fake<FileRepository>(files, "FileRepo")).register(
    TOKENS.ProfileRepo,
    fake<ProfileRepository>(
      {
        getMyProfile: async () => profile(),
        updateMyProfile: async (u) => {
          saved.push(u);
          return profile();
        },
        ...repo,
      },
      "ProfileRepo",
    ),
  );
  const wrapper = ({ children }: { children: React.ReactNode }) => <DIProvider container={container}>{children}</DIProvider>;
  const hook = renderHook(() => useEditProfileViewModel(), { wrapper });
  return { saved, ...hook };
}

beforeEach(() => mockShow.mockClear());

test("llena el formulario con el perfil actual", async () => {
  const { result } = render();
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.program).toBe("Diseño Gráfico");
  expect(result.current.institution).toBe("Universidad del Norte");
  expect(result.current.bio).toBe("Me gusta el diseño.");
  expect(result.current.skills).toEqual(["Figma", "Ilustración"]);
});

test("agregar una habilidad la limpia; una repetida (sin tildes ni mayúsculas) se rechaza", async () => {
  const { result } = render();
  await waitFor(() => expect(result.current.loading).toBe(false));
  let why: string | null = "x";
  act(() => {
    why = result.current.addSkill("  react   native ");
  });
  expect(why).toBeNull();
  expect(result.current.skills).toEqual(["Figma", "Ilustración", "react native"]);
  act(() => {
    why = result.current.addSkill("ILUSTRACION");
  });
  expect(why).toBe("Esa habilidad ya está en la lista.");
  act(() => {
    why = result.current.addSkill("   ");
  });
  expect(why).toBeNull();
  expect(result.current.skills).toHaveLength(3);
});

test("quitar una habilidad", async () => {
  const { result } = render();
  await waitFor(() => expect(result.current.loading).toBe(false));
  act(() => result.current.removeSkill(0));
  expect(result.current.skills).toEqual(["Ilustración"]);
});

test("guardar manda lo editado, avisa y devuelve true", async () => {
  const { result, saved } = render();
  await waitFor(() => expect(result.current.loading).toBe(false));
  act(() => result.current.setProgram("Arquitectura"));
  act(() => result.current.setBio("Hola"));
  let ok = false;
  await act(async () => {
    ok = await result.current.save();
  });
  expect(ok).toBe(true);
  expect(saved).toEqual([{ career: { program: "Arquitectura", institution: "Universidad del Norte" }, bio: "Hola", skills: ["Figma", "Ilustración"] }]);
  expect(mockShow).toHaveBeenCalledWith("Perfil actualizado");
  expect(result.current.saving).toBe(false);
});

test("si guardar falla deja el mensaje y devuelve false", async () => {
  const { result } = render({
    updateMyProfile: async () => {
      throw new Error("No tienes permiso para editar este perfil.");
    },
  });
  await waitFor(() => expect(result.current.loading).toBe(false));
  let ok = true;
  await act(async () => {
    ok = await result.current.save();
  });
  expect(ok).toBe(false);
  expect(result.current.error).toBe("No tienes permiso para editar este perfil.");
  expect(mockShow).not.toHaveBeenCalled();
});

test("no deja guardar si el perfil no pudo cargar (se pisaría con vacíos)", async () => {
  const { result, saved } = render({
    getMyProfile: async () => {
      throw new Error("Sin conexión.");
    },
  });
  await waitFor(() => expect(result.current.loadError).toBe("Sin conexión."));
  let ok = true;
  await act(async () => {
    ok = await result.current.save();
  });
  expect(ok).toBe(false);
  expect(saved).toEqual([]);
});

test("isEmpty: sin nada escrito es verdadero; con cualquier dato, falso", async () => {
  const { result } = render({ getMyProfile: async () => ({ ...profile(), career: { program: "", institution: "" }, bio: "  ", skills: [] }) });
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.isEmpty).toBe(true);
  act(() => result.current.setProgram("Derecho"));
  expect(result.current.isEmpty).toBe(false);
});

describe("foto de perfil", () => {
  const picked = { uri: "file:///a.jpg", fileName: "a.jpg", mimeType: "image/jpeg", folder: "avatars" };
  const ready = async (r: ReturnType<typeof render>) => waitFor(() => expect(r.result.current.loading).toBe(false));

  test("elegir una foto la sube al guardar, la manda y borra la anterior", async () => {
    (pickImage as jest.Mock).mockResolvedValue(picked);
    const uploadImage = jest.fn(async () => "nueva");
    const remove = jest.fn(async () => undefined);
    const r = render({ getMyProfile: async () => profile({ photo: "vieja" }) }, { uploadImage, remove });
    await ready(r);
    await act(async () => r.result.current.choosePhoto());
    expect(r.result.current.photoUri).toBe(picked.uri);
    await act(async () => {
      await r.result.current.save();
    });
    expect(uploadImage).toHaveBeenCalledWith(picked);
    expect(r.saved[0].photoRef).toBe("nueva");
    expect(remove).toHaveBeenCalledWith("vieja");
  });

  test("quitar la foto manda null y borra el archivo; sin tocarla no manda nada", async () => {
    const remove = jest.fn(async () => undefined);
    const r = render({ getMyProfile: async () => profile({ photo: "vieja" }) }, { remove });
    await ready(r);
    await act(async () => {
      await r.result.current.save();
    });
    expect(r.saved[0].photoRef).toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
    act(() => r.result.current.removePhoto());
    expect(r.result.current.shownPhoto).toBeNull();
    await act(async () => {
      await r.result.current.save();
    });
    expect(r.saved[1].photoRef).toBeNull();
    expect(remove).toHaveBeenCalledWith("vieja");
  });

  test("si guardar falla, borra la foto recién subida y conserva la anterior", async () => {
    (pickImage as jest.Mock).mockResolvedValue(picked);
    const remove = jest.fn(async () => undefined);
    const r = render(
      { updateMyProfile: async () => { throw new Error("sin red"); } },
      { uploadImage: async () => "nueva", remove },
    );
    await ready(r);
    await act(async () => r.result.current.choosePhoto());
    await act(async () => {
      expect(await r.result.current.save()).toBe(false);
    });
    expect(remove).toHaveBeenCalledWith("nueva");
    expect(remove).not.toHaveBeenCalledWith("vieja");
  });
});
