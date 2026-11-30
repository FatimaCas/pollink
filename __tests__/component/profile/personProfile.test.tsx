import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { emptyProfile } from "@/src/features/profile/domain/entities/UserProfile";
import { FollowRepository } from "@/src/features/follows/domain/repositories/FollowRepository";
import { MembersRepository } from "@/src/features/members/domain/repositories/MembersRepository";
import { RemoveMemberAction } from "@/src/features/members/presentation/components/RemoveMemberAction";
import { TaskRepository } from "@/src/features/tasks/domain/repositories/TaskRepository";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { MemberReview } from "@/src/features/reviews/domain/entities/MemberReview";
import { ReviewRepository } from "@/src/features/reviews/domain/repositories/ReviewRepository";
import { ProfileView } from "@/src/features/profile/presentation/components/ProfileView";
import CollaborationHistoryScreen from "@/src/features/profile/presentation/screens/CollaborationHistoryScreen";
import PersonProfileScreen from "@/src/features/profile/presentation/screens/PersonProfileScreen";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { NO_TRUST } from "@/src/features/trust/domain/entities/TrustMetrics";
import { TrustRepository } from "@/src/features/trust/domain/repositories/TrustRepository";
import { fake } from "../../support/fake";
import { profile } from "../../support/profileFixtures";
import { ownProject } from "../../support/projectFixtures";
import { renderScreen } from "../../support/renderScreen";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: Record<string, unknown> = { userId: "u9" };
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession(),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockParams }),
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, addListener: () => () => {}, setOptions: () => {} }),
}));

beforeEach(() => {
  mockNavigate.mockClear();
  mockGoBack.mockClear();
  mockParams = { userId: "u9" };
});

describe("PersonProfileScreen", () => {
  function setup({ getProfileOf = async () => profile({ userId: "u9", name: "Mateo Ríos" }), projects = [ownProject({ id: "a", title: "Huerta" })] as ReturnType<typeof ownProject>[], follows = {} as Partial<FollowRepository>, members = {} as Partial<MembersRepository>, tasks = {} as Partial<TaskRepository> } = {}) {
    const c = new Container()
      .register(TOKENS.FollowRepo, fake<FollowRepository>({ followingIds: async () => [], followersCount: async () => 3, ...follows }, "FollowRepo"))
      .register(TOKENS.ProfileRepo, fake<ProfileRepository>({ getProfileOf, getPeopleOf: async () => ({}) }, "ProfileRepo"))
      .register(TOKENS.MembersRepo, fake<MembersRepository>({ activeMembers: async () => [], ...members }, "MembersRepo"))
      .register(TOKENS.TaskRepo, fake<TaskRepository>(tasks, "TaskRepo"))
      .register(TOKENS.ProjectRepo, fake<ProjectRepository>({ getProjectsOfPerson: async () => projects }, "ProjectRepo"))
      .register(TOKENS.TrustRepo, fake<TrustRepository>({ getTrustMetricsOf: async () => NO_TRUST }, "TrustRepo"));
    return renderScreen(PersonProfileScreen, c);
  }

  test("muestra el perfil de la otra persona, sin «Editar perfil»", async () => {
    setup();
    expect(await screen.findByTestId(ProfileView.nameKey)).toHaveTextContent("Mateo Ríos");
    expect(screen.getByTestId(ProfileView.programKey)).toHaveTextContent("Diseño Gráfico");
    expect(screen.queryByText("Editar perfil")).toBeNull();
  });

  test("muestra los seguidores y deja seguir a la persona", async () => {
    const follow = jest.fn(async () => {});
    setup({ follows: { follow } });
    expect(await screen.findByTestId(PersonProfileScreen.followersKey)).toHaveTextContent("3 seguidores");
    fireEvent.press(screen.getByTestId(PersonProfileScreen.followKey));
    expect(await screen.findByText("Siguiendo")).toBeTruthy();
    expect(follow).toHaveBeenCalledWith({ followerId: "u2", followedId: "u9" });
  });

  test("al dejar de seguir, el contador se vuelve a pedir", async () => {
    let count = 1;
    const unfollow = jest.fn(async () => {
      count = 0;
    });
    setup({ follows: { followingIds: async () => ["u9"], followersCount: async () => count, unfollow } });
    expect(await screen.findByTestId(PersonProfileScreen.followersKey)).toHaveTextContent("1 seguidor");
    fireEvent.press(await screen.findByText("Siguiendo"));
    await waitFor(() => expect(screen.getByTestId(PersonProfileScreen.followersKey)).toHaveTextContent("0 seguidores"));
  });

  test("en su propio perfil no hay botón de seguir", async () => {
    mockParams = { userId: "u2" };
    setup({ getProfileOf: async () => profile({ userId: "u2", name: "Laura Pérez" }) });
    await screen.findByTestId(ProfileView.nameKey);
    expect(screen.queryByTestId(PersonProfileScreen.followKey)).toBeNull();
  });

  test("sin fila de perfil usa un nombre genérico", async () => {
    setup({ getProfileOf: async () => emptyProfile("u9") });
    expect(await screen.findByTestId(ProfileView.nameKey)).toHaveTextContent("Usuario");
  });

  test("lista en qué anda y abre el proyecto", async () => {
    setup();
    expect(await screen.findByText("En qué anda")).toBeTruthy();
    fireEvent.press(await screen.findByTestId("profileProject.a"));
    expect(mockNavigate).toHaveBeenCalledWith("ProjectInfo", { projectId: "a" });
  });

  test("abre el historial de colaboración", async () => {
    setup();
    fireEvent.press(await screen.findByTestId(PersonProfileScreen.historyKey));
    expect(mockNavigate).toHaveBeenCalledWith("CollaborationHistory", { userId: "u9" });
  });

  test("la confianza solo aparece si se llega desde un proyecto", async () => {
    setup();
    await screen.findByTestId(ProfileView.nameKey);
    expect(screen.queryByTestId(PersonProfileScreen.trustKey)).toBeNull();
    expect(screen.queryByTestId("trustSection")).toBeNull();
  });

  test("desde un proyecto muestra la confianza en el mismo perfil", async () => {
    mockParams = { userId: "u9", projectId: "p1" };
    setup();
    expect(await screen.findByTestId(PersonProfileScreen.trustKey)).toBeTruthy();
    expect(await screen.findByTestId("trustSection")).toBeTruthy();
    expect(screen.getByText("Aparecen cuando colabora en un proyecto.")).toBeTruthy();
    fireEvent.press(screen.getByTestId(PersonProfileScreen.trustKey));
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  describe("quitar del proyecto", () => {
    const at = (userId: string, role: "owner" | "collaborator") => ({ userId, role, joinedAt: new Date(2026, 9, 1) });
    const confirmDialog = async () => {
      fireEvent.press(await screen.findByTestId(`${RemoveMemberAction.key}.confirm.confirm`));
      await act(async () => {});
    };

    test("el creador quita al miembro, se liberan sus tareas y vuelve atrás", async () => {
      mockParams = { userId: "u9", projectId: "p1" };
      const remove = jest.fn().mockResolvedValue(undefined);
      const release = jest.fn().mockResolvedValue(0);
      setup({ members: { activeMembers: async () => [at("u2", "owner"), at("u9", "collaborator")], remove }, tasks: { releaseUnfinishedTasks: release } });
      fireEvent.press(await screen.findByTestId(RemoveMemberAction.key));
      await confirmDialog();
      expect(remove).toHaveBeenCalledWith({ projectId: "p1", memberUserId: "u9", requestedBy: "u2" });
      expect(release).toHaveBeenCalledWith({ projectId: "p1", userId: "u9" });
      expect(mockGoBack).toHaveBeenCalled();
    });

    test("si falla avisa y no vuelve atrás", async () => {
      mockParams = { userId: "u9", projectId: "p1" };
      setup({ members: { activeMembers: async () => [at("u2", "owner"), at("u9", "collaborator")], remove: jest.fn().mockRejectedValue(new Error("sin red")) } });
      fireEvent.press(await screen.findByTestId(RemoveMemberAction.key));
      await confirmDialog();
      expect(await screen.findByTestId(`${RemoveMemberAction.key}.confirm.error`)).toHaveTextContent("sin red");
      expect(mockGoBack).not.toHaveBeenCalled();
    });

    test("un colaborador no ve la acción", async () => {
      mockParams = { userId: "u9", projectId: "p1" };
      setup({ members: { activeMembers: async () => [at("u1", "owner"), at("u2", "collaborator"), at("u9", "collaborator")] } });
      await screen.findByTestId(PersonProfileScreen.trustKey);
      expect(screen.queryByTestId(RemoveMemberAction.key)).toBeNull();
    });

    test("sin projectId no aparece", async () => {
      setup({ members: { activeMembers: async () => [at("u2", "owner"), at("u9", "collaborator")] } });
      await screen.findByTestId(ProfileView.nameKey);
      expect(screen.queryByTestId(RemoveMemberAction.key)).toBeNull();
    });
  });

  test("si no carga ofrece reintentar", async () => {
    let fail = true;
    setup({
      getProfileOf: async () => {
        if (fail) throw new Error("Sin conexión.");
        return profile({ userId: "u9", name: "Mateo Ríos" });
      },
    });
    expect(await screen.findByText("Sin conexión.")).toBeTruthy();
    fail = false;
    fireEvent.press(screen.getByTestId(PersonProfileScreen.retryKey));
    expect(await screen.findByTestId(ProfileView.nameKey)).toBeTruthy();
  });
});

describe("CollaborationHistoryScreen", () => {
  // u9 creó «Mío» (abierto) y «Viejo» (cerrado); colabora en «Huerta»; salió
  // de «Radio» (sigue abierto) y estuvo en «Feria» hasta que cerró.
  const all = [
    ownProject({ id: "mio", title: "Mío", ownerId: "u9", status: "open" }),
    ownProject({ id: "viejo", title: "Viejo", ownerId: "u9", status: "closed" }),
    ownProject({ id: "huerta", title: "Huerta", ownerId: "u1", status: "open" }),
    ownProject({ id: "radio", title: "Radio", ownerId: "u1", status: "open" }),
    ownProject({ id: "feria", title: "Feria", ownerId: "u1", status: "closed" }),
  ];
  const activeNow = all.filter((p) => ["mio", "viejo", "huerta", "feria"].includes(p.id));
  const setup = (
    getProjectsParticipatedBy: ProjectRepository["getProjectsParticipatedBy"] = async () => all,
    getProjectsOfPerson: ProjectRepository["getProjectsOfPerson"] = async () => activeNow,
    reviewsOf: ReviewRepository["reviewsOf"] = async () => [],
  ) =>
    renderScreen(
      CollaborationHistoryScreen,
      new Container()
        .register(TOKENS.ProjectRepo, fake<ProjectRepository>({ getProjectsParticipatedBy, getProjectsOfPerson }, "ProjectRepo"))
        .register(
          TOKENS.ProfileRepo,
          fake<ProfileRepository>({ getPeopleOf: async () => ({ u9: { name: "Beto Ruiz", photo: null }, u1: { name: "Ana Torres", photo: null } }) }, "ProfileRepo"),
        )
        .register(TOKENS.ReviewRepo, fake<ReviewRepository>({ reviewsOf }, "ReviewRepo")),
    );
  const review = (over: Partial<MemberReview> = {}): MemberReview => ({
    id: "rv1",
    projectId: "feria",
    reviewerId: "u1",
    revieweeId: "u9",
    body: "Cumplió todo lo que tomó y ayudó a los demás.",
    createdAt: new Date(Date.now() - 3 * 86_400_000),
    updatedAt: new Date(Date.now() - 3 * 86_400_000),
    ...over,
  });
  const inSection = (key: string, id: string) => within(screen.getByTestId(`history.section.${key}`)).queryByTestId(`history.${id}`);

  test("reparte los proyectos en las tres secciones de Imker", async () => {
    setup();
    expect(await screen.findByTestId("history.mio")).toBeTruthy();
    expect(inSection("collaborating", "huerta")).toBeTruthy();
    expect(inSection("created", "mio")).toBeTruthy();
    expect(inSection("previous", "viejo")).toBeTruthy();
    expect(inSection("previous", "feria")).toBeTruthy();
    // Los cerrados salen de «Creados» y «Colaborando».
    expect(inSection("created", "viejo")).toBeNull();
    expect(screen.getByTestId("history.section.previous.count")).toHaveTextContent("3");
    expect(screen.getByTestId(CollaborationHistoryScreen.totalKey)).toHaveTextContent("5 proyectos");
    expect(await screen.findByText("Beto Ruiz")).toBeTruthy();
  });

  test("un proyecto abierto del que salió va a «anteriores»", async () => {
    setup();
    await screen.findByTestId("history.mio");
    expect(inSection("previous", "radio")).toBeTruthy();
    expect(inSection("collaborating", "radio")).toBeNull();
  });

  test("la tarjeta solo lleva el título del proyecto (sin descripción ni miembros)", async () => {
    setup();
    expect(await screen.findByTestId("history.huerta.title")).toHaveTextContent("Huerta");
    expect(screen.queryByText("Cultivos en la terraza")).toBeNull();
    expect(screen.queryByTestId("history.huerta.members")).toBeNull();
    expect(screen.queryByTestId("history.huerta.status")).toBeNull();
  });

  test("tocarla abre el detalle público del proyecto", async () => {
    setup();
    fireEvent.press(await screen.findByTestId("history.huerta"));
    expect(mockNavigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "huerta" });
  });

  test("con onlyPrevious solo muestra «Proyectos anteriores»", async () => {
    mockParams = { userId: "u9", onlyPrevious: true };
    setup();
    expect(await screen.findByTestId("history.viejo")).toBeTruthy();
    expect(screen.queryByTestId("history.section.collaborating")).toBeNull();
    expect(screen.queryByTestId("history.section.created")).toBeNull();
    expect(screen.queryByTestId("history.mio")).toBeNull();
    expect(screen.queryByTestId("history.huerta")).toBeNull();
    expect(screen.getByTestId(CollaborationHistoryScreen.totalKey)).toHaveTextContent("3 proyectos");
  });

  test("cada sección vacía lo dice", async () => {
    setup(async () => [], async () => []);
    expect(await screen.findByText("Sin historial todavía")).toBeTruthy();
    expect(screen.getByText("No colabora en ningún proyecto ahora.")).toBeTruthy();
    expect(screen.getByText("No ha creado proyectos abiertos.")).toBeTruthy();
    expect(screen.getByText("Aquí aparecerán los proyectos que ya cerraron.")).toBeTruthy();
  });

  test("bajo un proyecto anterior muestra la reseña del creador, firmada", async () => {
    setup(undefined, undefined, async () => [review()]);
    expect(await screen.findByTestId("history.feria.review.body")).toHaveTextContent("Cumplió todo lo que tomó y ayudó a los demás.");
    expect(await screen.findByTestId("history.feria.review.author")).toHaveTextContent("Firmada por Ana Torres · hace 3 d");
    expect(screen.getByTestId("history.feria.title")).toHaveTextContent("Feria");
    expect(screen.queryByTestId("history.viejo.review")).toBeNull();
  });

  test("una reseña cambiada después dice «editada»", async () => {
    setup(undefined, undefined, async () => [review({ updatedAt: new Date(Date.now() - 86_400_000) })]);
    expect(await screen.findByTestId("history.feria.review.author")).toHaveTextContent("Firmada por Ana Torres · editada hace 1 d");
  });

  test("si las reseñas no se pueden leer, el historial se ve igual", async () => {
    setup(undefined, undefined, async () => {
      throw new Error("sin permiso");
    });
    expect(await screen.findByTestId("history.feria")).toBeTruthy();
    expect(screen.queryByTestId("history.feria.review")).toBeNull();
    expect(screen.queryByText("sin permiso")).toBeNull();
  });

  test("si falla ofrece reintentar", async () => {
    let fail = true;
    setup(async () => {
      if (fail) throw new Error("Sin conexión.");
      return all;
    });
    expect(await screen.findByText("Sin conexión.")).toBeTruthy();
    fail = false;
    fireEvent.press(screen.getByTestId(CollaborationHistoryScreen.retryKey));
    expect(await screen.findByTestId("history.mio")).toBeTruthy();
  });
});
