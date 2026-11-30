import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { pickImage } from "@/src/features/files/presentation/pickImage";
import { FileRepository } from "@/src/features/files/domain/repositories/FileRepository";
import { ProjectsFailure } from "@/src/features/projects/domain/ProjectsFailure";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { useProjectInfoViewModel } from "@/src/features/projects/presentation/viewmodels/useProjectInfoViewModel";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import { fake } from "../../support/fake";
import { ownProject } from "../../support/projectFixtures";
import { fakeSession } from "../../support/sessionMock";

let mockSession = fakeSession();
jest.mock("@/src/features/files/presentation/pickImage", () => ({ pickImage: jest.fn() }));
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({ useSession: () => mockSession }));

// La sesión es `u2`; por defecto, la dueña del proyecto.
function render(projects: Partial<ProjectRepository>, requests: Partial<JoinRequestRepository> = {}, files: Partial<FileRepository> = {}) {
  const c = new Container()
    .register(TOKENS.FileRepo, fake<FileRepository>(files, "FileRepo"))
    .register(TOKENS.ProjectRepo, fake<ProjectRepository>({ getProject: async () => ownProject(), ...projects }, "ProjectRepo"))
    .register(TOKENS.JoinRequestRepo, fake<JoinRequestRepository>({ pendingCount: async () => 2, ...requests }, "JoinRequestRepo"));
  const wrapper = ({ children }: { children: React.ReactNode }) => <DIProvider container={c}>{children}</DIProvider>;
  return renderHook(() => useProjectInfoViewModel("p1"), { wrapper }).result;
}

const loaded = async (result: ReturnType<typeof render>) => waitFor(() => expect(result.current.loading).toBe(false));

beforeEach(() => {
  mockSession = fakeSession();
});

test("el creador puede editar y ve sus solicitudes pendientes", async () => {
  const result = render({});
  await loaded(result);
  expect(result.current).toMatchObject({ isOwner: true, canEdit: true, pendingRequests: 2, dirty: false });
});

test("un miembro no edita ni consulta solicitudes", async () => {
  const pendingCount = jest.fn();
  const result = render({ getProject: async () => ownProject({ ownerId: "u9" }) }, { pendingCount });
  await loaded(result);
  expect(result.current).toMatchObject({ isOwner: false, canEdit: false, pendingRequests: 0 });
  expect(pendingCount).not.toHaveBeenCalled();
});

test("un proyecto cerrado no se edita, ni siquiera su creador", async () => {
  const result = render({ getProject: async () => ownProject({ status: "closed" }) });
  await loaded(result);
  expect(result.current).toMatchObject({ isOwner: true, canEdit: false });
});

test("editar marca el borrador y guardar lo manda limpio", async () => {
  const updateBasicInfo = jest.fn(async ({ draft }) => ownProject({ ...draft }));
  const result = render({ updateBasicInfo });
  await loaded(result);
  act(() => result.current.setTitle("Huerta 2.0"));
  let why: string | null = null;
  act(() => {
    why = result.current.addLabel("skills", "Riego");
  });
  expect(why).toBeNull();
  act(() => {
    why = result.current.addLabel("jobs", "biologia");
  });
  expect(why).toBe("Esa carrera ya está en la lista.");
  expect(result.current.dirty).toBe(true);
  await act(async () => {
    expect(await result.current.save()).toBe(true);
  });
  expect(updateBasicInfo).toHaveBeenCalledWith({
    projectId: "p1",
    draft: { title: "Huerta 2.0", description: "Cultivos en la terraza", jobs: ["Biología"], skills: ["Riego"] },
  });
  expect(result.current.dirty).toBe(false);
});

test("descartar vuelve a lo guardado", async () => {
  const result = render({});
  await loaded(result);
  act(() => result.current.setDescription("otra"));
  act(() => result.current.discard());
  expect(result.current.dirty).toBe(false);
});

test("un borrador sin nombre o un error del servidor quedan en saveError", async () => {
  const updateBasicInfo = jest.fn().mockRejectedValue(new ProjectsFailure("El proyecto está cerrado: ya no se puede editar."));
  const result = render({ updateBasicInfo });
  await loaded(result);
  act(() => result.current.setTitle(" "));
  await act(async () => {
    expect(await result.current.save()).toBe(false);
  });
  expect(result.current.saveError).toBe("Ponle un nombre al proyecto.");
  expect(updateBasicInfo).not.toHaveBeenCalled();
  act(() => result.current.setTitle("Huerta"));
  act(() => result.current.setDescription("Otra descripción"));
  await act(async () => {
    await result.current.save();
  });
  expect(result.current.saveError).toBe("El proyecto está cerrado: ya no se puede editar.");
});

describe("close (C5)", () => {
  test("el creador cierra el proyecto: queda cerrado y ya no se edita", async () => {
    const closeProject = jest.fn(async () => ownProject({ status: "closed" }));
    const result = render({ closeProject });
    await loaded(result);
    expect(result.current.canClose).toBe(true);
    await act(async () => {
      expect(await result.current.close()).toBe(true);
    });
    expect(closeProject).toHaveBeenCalledWith("p1");
    expect(result.current).toMatchObject({ canClose: false, canEdit: false, closing: false });
    expect(result.current.project?.status).toBe("closed");
  });

  test("un miembro no puede cerrarlo", async () => {
    const closeProject = jest.fn();
    const result = render({ getProject: async () => ownProject({ ownerId: "u9" }), closeProject });
    await loaded(result);
    expect(result.current.canClose).toBe(false);
    await act(async () => {
      expect(await result.current.close()).toBe(false);
    });
    expect(closeProject).not.toHaveBeenCalled();
  });

  test("uno ya cerrado no se vuelve a cerrar", async () => {
    const result = render({ getProject: async () => ownProject({ status: "closed" }) });
    await loaded(result);
    expect(result.current.canClose).toBe(false);
  });

  test("si falla, el proyecto sigue abierto", async () => {
    const result = render({ closeProject: jest.fn().mockRejectedValue(new Error("sin red")) });
    await loaded(result);
    await act(async () => {
      expect(await result.current.close()).toBe(false);
    });
    expect(result.current.project?.status).toBe("open");
    expect(result.current.closing).toBe(false);
  });
});

describe("foto", () => {
  const image = { uri: "file:///f.jpg", fileName: "f.jpg", mimeType: "image/jpeg" };

  test("elegir otra foto sube la nueva, la guarda y borra la anterior", async () => {
    const uploadImage = jest.fn(async () => "file_new");
    const remove = jest.fn(async () => undefined);
    const updateBasicInfo = jest.fn(async () => ownProject({ imageUrl: "file_new" }));
    const result = render({ getProject: async () => ownProject({ imageUrl: "file_old" }), updateBasicInfo }, {}, { uploadImage, remove });
    await loaded(result);
    (pickImage as jest.Mock).mockResolvedValueOnce(image);
    await act(async () => result.current.choosePhoto());
    expect(result.current.dirty).toBe(true);
    await act(async () => {
      expect(await result.current.save()).toBe(true);
    });
    expect(updateBasicInfo).toHaveBeenCalledWith({ projectId: "p1", draft: expect.objectContaining({ imageRef: "file_new" }) });
    expect(remove).toHaveBeenCalledWith("file_old");
    expect(result.current.dirty).toBe(false);
  });

  test("si guardar falla, borra la foto recién subida y deja la anterior", async () => {
    const remove = jest.fn(async () => undefined);
    const result = render(
      {
        getProject: async () => ownProject({ imageUrl: "file_old" }),
        updateBasicInfo: async () => {
          throw new ProjectsFailure("sin red");
        },
      },
      {},
      { uploadImage: async () => "file_new", remove },
    );
    await loaded(result);
    (pickImage as jest.Mock).mockResolvedValueOnce(image);
    await act(async () => result.current.choosePhoto());
    await act(async () => {
      expect(await result.current.save()).toBe(false);
    });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("file_new");
  });

  test("quitar la foto manda null y borra el archivo", async () => {
    const remove = jest.fn(async () => undefined);
    const updateBasicInfo = jest.fn(async () => ownProject({ imageUrl: null }));
    const result = render({ getProject: async () => ownProject({ imageUrl: "file_old" }), updateBasicInfo }, {}, { remove });
    await loaded(result);
    act(() => result.current.removePhoto());
    expect(result.current.dirty).toBe(true);
    await act(async () => {
      await result.current.save();
    });
    expect(updateBasicInfo).toHaveBeenCalledWith({ projectId: "p1", draft: expect.objectContaining({ imageRef: null }) });
    expect(remove).toHaveBeenCalledWith("file_old");
  });

  test("una foto vieja con enlace directo no se manda a borrar", async () => {
    const remove = jest.fn();
    const result = render(
      { getProject: async () => ownProject({ imageUrl: "https://x.co/a.jpg" }), updateBasicInfo: async () => ownProject() },
      {},
      { uploadImage: async () => "file_new", remove },
    );
    await loaded(result);
    (pickImage as jest.Mock).mockResolvedValueOnce(image);
    await act(async () => result.current.choosePhoto());
    await act(async () => {
      await result.current.save();
    });
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("recargar al volver a la pantalla", () => {
  test("no pisa lo que el creador escribió y no guardó", async () => {
    const getProject = jest.fn(async () => ownProject({ title: "Original" }));
    const result = render({ getProject });
    await loaded(result);
    act(() => result.current.setTitle("Mi cambio sin guardar"));
    expect(result.current.dirty).toBe(true);
    act(() => result.current.reload());
    await waitFor(() => expect(getProject).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(result.current.draft.title).toBe("Mi cambio sin guardar");
    expect(result.current.dirty).toBe(true);
  });

  test("sin cambios propios sí toma lo nuevo del servidor", async () => {
    const getProject = jest.fn().mockResolvedValueOnce(ownProject({ title: "Original" })).mockResolvedValue(ownProject({ title: "Editado en otro lado" }));
    const result = render({ getProject });
    await loaded(result);
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.draft.title).toBe("Editado en otro lado"));
    expect(result.current.dirty).toBe(false);
  });

  test("tras guardar, una recarga vuelve a traer lo del servidor", async () => {
    const updateBasicInfo = jest.fn(async ({ draft }) => ownProject({ ...draft }));
    const getProject = jest.fn().mockResolvedValueOnce(ownProject({ title: "A" })).mockResolvedValue(ownProject({ title: "Otro" }));
    const result = render({ getProject, updateBasicInfo });
    await loaded(result);
    act(() => result.current.setTitle("B"));
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.draft.title).toBe("B");
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.draft.title).toBe("Otro"));
  });
});
