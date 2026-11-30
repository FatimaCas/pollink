import { renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import { useSavedProjectsViewModel } from "@/src/features/discover/presentation/viewmodels/useSavedProjectsViewModel";
import { useSavedToggle } from "@/src/features/discover/presentation/viewmodels/useSavedToggle";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { useMyProfileViewModel } from "@/src/features/profile/presentation/viewmodels/useMyProfileViewModel";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { useMyProjectsViewModel } from "@/src/features/projects/presentation/viewmodels/useMyProjectsViewModel";
import { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import { project } from "../../support/discoverFixtures";
import { fake } from "../../support/fake";
import { profile } from "../../support/profileFixtures";
import { ownProject } from "../../support/projectFixtures";
import { fakeSession } from "../../support/sessionMock";

// Las pestañas siguen montadas cuando la sesión cambia (invitado → cuenta, o de
// una cuenta a otra). Lo que se lee con una cuenta no debe verse con la otra.
let mockSession = fakeSession();
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({ useSession: () => mockSession }));
jest.mock("@/src/core/feedback/SnackbarProvider", () => ({ useSnackbar: () => jest.fn() }));

// Una sesión falsa coherente: `user`, `currentUser` y `displayName` de la misma persona.
const account = (userId: string, name: string, over: Record<string, unknown> = {}) => {
  const user = { userId, name, email: `${userId}@x.co`, isAnonymous: false, ...over };
  return fakeSession({ user, currentUser: () => user, displayName: name, isGuest: user.isAnonymous, hasAccount: !user.isAnonymous });
};
const ana = account("ana", "Ana");
const beto = account("beto", "Beto");
const guest = account("inv", "Invitado", { isAnonymous: true });
const loggedOut = fakeSession({ user: null, hasAccount: false, currentUser: () => null });

const wrapperFor = (c: Container) =>
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <DIProvider container={c}>{children}</DIProvider>;
  };

beforeEach(() => {
  mockSession = ana;
});

describe("Perfil", () => {
  const container = () =>
    new Container().register(
      TOKENS.ProfileRepo,
      fake<ProfileRepository>({
        ensureMyProfile: async () => {},
        getMyProfile: async () => profile({ name: mockSession.displayName }),
      }),
    );

  test("de invitado a cuenta pasa por «cargando», no por «No pudimos cargar tu perfil»", async () => {
    mockSession = guest;
    const states: string[] = [];
    const { result, rerender } = renderHook(
      () => {
        const vm = useMyProfileViewModel();
        states.push(`${vm.needsAccount ? "sin-cuenta" : vm.loading ? "cargando" : vm.profile ? "perfil" : "VACÍO"}`);
        return vm;
      },
      { wrapper: wrapperFor(container()) },
    );
    expect(result.current.needsAccount).toBe(true);
    mockSession = ana;
    rerender({});
    await waitFor(() => expect(result.current.profile?.name).toBe("Ana"));
    expect(states).not.toContain("VACÍO");
    expect(states).toContain("cargando");
  });

  test("de una cuenta a otra no se ve el perfil de la anterior mientras carga", async () => {
    const seen: (string | undefined)[] = [];
    const { result, rerender } = renderHook(
      () => {
        const vm = useMyProfileViewModel();
        seen.push(vm.profile?.name);
        return vm;
      },
      { wrapper: wrapperFor(container()) },
    );
    await waitFor(() => expect(result.current.profile?.name).toBe("Ana"));
    seen.length = 0;
    mockSession = beto;
    rerender({});
    await waitFor(() => expect(result.current.profile?.name).toBe("Beto"));
    expect(seen).not.toContain("Ana");
  });
});

describe("Mis proyectos", () => {
  test("de una cuenta a otra se vacía y vuelve a cargar", async () => {
    const container = new Container()
      .register(
        TOKENS.ProjectRepo,
        fake<ProjectRepository>({
          getProjectsOfPerson: async (id) => [ownProject({ id: `de-${id}`, ownerId: id })],
          getProjects: async () => [],
        }),
      )
      .register(TOKENS.InvitationRepo, fake<InvitationRepository>({ pendingFor: async () => [] }))
      .register(TOKENS.JoinRequestRepo, fake<JoinRequestRepository>({ pendingCount: async () => 0, requestsOf: async () => [] }));
    const seen: string[][] = [];
    const { result, rerender } = renderHook(
      () => {
        const vm = useMyProjectsViewModel();
        seen.push(vm.owned.map((p) => p.id));
        return vm;
      },
      { wrapper: wrapperFor(container) },
    );
    await waitFor(() => expect(result.current.owned.map((p) => p.id)).toEqual(["de-ana"]));
    seen.length = 0;
    mockSession = beto;
    rerender({});
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.owned.map((p) => p.id)).toEqual(["de-beto"]));
    expect(seen.flat()).not.toContain("de-ana");
  });
});

describe("Guardados", () => {
  const repoFor = () => {
    const saved = new Map<string, Set<string>>([
      ["ana", new Set(["p1"])],
      ["beto", new Set()],
    ]);
    const repo = fake<DiscoverRepository>(
      {
        savedIds: async (id) => [...(saved.get(id) ?? [])],
        savedProjects: async (id) => [...(saved.get(id) ?? [])].map((p) => project({ id: p })),
        save: async ({ userId, projectId }) => void saved.get(userId)?.add(projectId),
        unsave: async ({ userId, projectId }) => void saved.get(userId)?.delete(projectId),
      },
      "DiscoverRepo",
    );
    return new Container()
      .register(TOKENS.DiscoverRepo, repo)
      .register(TOKENS.ProjectRepo, fake<ProjectRepository>({ getProjects: async () => [] }));
  };

  test("cerrar sesión vacía las marcas de Descubrir/Explorar, y tocar guarda en vez de quitar", async () => {
    const { result, rerender } = renderHook(() => useSavedToggle(), { wrapper: wrapperFor(repoFor()) });
    await waitFor(() => expect(result.current.savedIds.has("p1")).toBe(true));
    mockSession = loggedOut;
    rerender({});
    expect(result.current.savedIds.size).toBe(0);
  });

  test("las tres pantallas comparten los guardados: lo guardado en una se ve en la otra", async () => {
    const container = repoFor();
    const { result } = renderHook(() => ({ a: useSavedToggle(), b: useSavedToggle() }), { wrapper: wrapperFor(container) });
    await waitFor(() => expect(result.current.a.savedIds.has("p1")).toBe(true));
    await result.current.a.toggleSaved(project({ id: "p9" }));
    await waitFor(() => expect(result.current.b.savedIds.has("p9")).toBe(true));
  });

  test("quitar en Guardados lo desmarca también en Descubrir", async () => {
    const container = repoFor();
    const { result } = renderHook(() => ({ toggle: useSavedToggle(), saved: useSavedProjectsViewModel() }), { wrapper: wrapperFor(container) });
    await waitFor(() => expect(result.current.toggle.savedIds.has("p1")).toBe(true));
    await waitFor(() => expect(result.current.saved.projects).toHaveLength(1));
    await result.current.saved.unsave(result.current.saved.projects[0]);
    await waitFor(() => expect(result.current.toggle.savedIds.has("p1")).toBe(false));
  });

  test("Guardados de una cuenta no se ven con otra mientras carga", async () => {
    const seen: string[][] = [];
    const { result, rerender } = renderHook(
      () => {
        const vm = useSavedProjectsViewModel();
        seen.push(vm.projects.map((p) => p.id));
        return vm;
      },
      { wrapper: wrapperFor(repoFor()) },
    );
    await waitFor(() => expect(result.current.projects.map((p) => p.id)).toEqual(["p1"]));
    seen.length = 0;
    mockSession = beto;
    rerender({});
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(seen.flat()).not.toContain("p1");
  });
});
