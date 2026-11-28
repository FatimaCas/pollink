import { fireEvent, screen } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import { ProjectInvitation } from "@/src/features/invitations/domain/entities/ProjectInvitation";
import { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import { MembersRepository } from "@/src/features/members/domain/repositories/MembersRepository";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { CoCreatedProjectsView } from "@/src/features/projects/presentation/components/CoCreatedProjectsView";
import { OtherProjectsView } from "@/src/features/projects/presentation/components/OtherProjectsView";
import ProjectsScreen from "@/src/features/projects/presentation/screens/ProjectsScreen";
import { JoinRequest } from "@/src/features/requests/domain/entities/JoinRequest";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import { fake } from "../../support/fake";
import { ownProject } from "../../support/projectFixtures";
import { renderScreen } from "../../support/renderScreen";

const mockNavigate = jest.fn();
const mockSignIn = jest.fn(() => false);
let mockSessionOver: Record<string, unknown> = {};
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession({ ensureLoggedIn: mockSignIn, ...mockSessionOver }),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate, addListener: () => () => {}, setOptions: () => {} }),
}));

const K = ProjectsScreen;

const invitation = (projectId: string): ProjectInvitation => ({
  id: `i-${projectId}`,
  projectId,
  userId: "u2",
  email: "",
  status: "pending",
  invitedBy: "u9",
  createdAt: null,
  respondedAt: null,
});

const request = (projectId: string, state: JoinRequest["state"] = "pending"): JoinRequest => ({
  id: `r-${projectId}`,
  userId: "u2",
  projectId,
  state,
  createdAt: null,
  updatedAt: null,
  reviewedBy: null,
});

// La sesión es `u2`. Los proyectos pedidos por id son de `u9`, con título «Proyecto <id>».
function setup({
  mine = async () => [],
  pendingFor = async () => [],
  requestsOf = async () => [],
  pendingCount = async () => 0,
}: {
  mine?: ProjectRepository["getProjectsOfPerson"];
  pendingFor?: InvitationRepository["pendingFor"];
  requestsOf?: JoinRequestRepository["requestsOf"];
  pendingCount?: JoinRequestRepository["pendingCount"];
} = {}) {
  const byId = (id: string) => ownProject({ id, ownerId: "u9", title: `Proyecto ${id}` });
  const c = new Container()
    .register(
      TOKENS.ProjectRepo,
      fake<ProjectRepository>(
        { getProjectsOfPerson: mine, getProjects: async (ids) => ids.map(byId), getProject: async (id) => byId(id) },
        "ProjectRepo",
      ),
    )
    .register(TOKENS.InvitationRepo, fake<InvitationRepository>({ pendingFor }, "InvitationRepo"))
    .register(TOKENS.JoinRequestRepo, fake<JoinRequestRepository>({ requestsOf, pendingCount, cancelPending: async () => 0 }, "JoinRequestRepo"))
    .register(TOKENS.MembersRepo, fake<MembersRepository>({}, "MembersRepo"))
    .register(TOKENS.DiscoverRepo, fake<DiscoverRepository>({ savedProjects: async () => [] }, "DiscoverRepo"));
  return renderScreen(ProjectsScreen, c);
}

beforeEach(() => {
  mockNavigate.mockClear();
  mockSignIn.mockClear();
  mockSessionOver = {};
});

test("solo hay dos pestañas, como en el diseño", () => {
  setup();
  expect(screen.getByTestId(`${K.tabsKey}.mine`)).toBeTruthy();
  expect(screen.getByTestId(`${K.tabsKey}.others`)).toBeTruthy();
  expect(screen.queryByTestId(`${K.tabsKey}.saved`)).toBeNull();
});

describe("Mis proyectos", () => {
  test("la tarjeta muestra miembros, estado y solicitudes, y abre la ficha", async () => {
    setup({
      mine: async () => [ownProject({ id: "a", title: "Huerta", memberCount: 3 })],
      pendingCount: async () => 5,
    });
    expect(await screen.findByTestId("myProjectCard.a.requests")).toHaveTextContent("(5) Solicitudes");
    expect(screen.getByTestId("myProjectCard.a.members")).toHaveTextContent("3 Miembros");
    expect(screen.getByTestId("myProjectCard.a.status")).toHaveTextContent("Abierto");
    fireEvent.press(screen.getByTestId("myProjectCard.a"));
    expect(mockNavigate).toHaveBeenCalledWith("ProjectInfo", { projectId: "a" });
  });

  test("«Nuevo» abre el formulario", async () => {
    setup({ mine: async () => [ownProject({ id: "a" })] });
    fireEvent.press(await screen.findByTestId(CoCreatedProjectsView.createKey));
    expect(mockNavigate).toHaveBeenCalledWith("CreateProject");
  });

  test("sin proyectos propios invita a crear el primero", async () => {
    setup();
    fireEvent.press(await screen.findByTestId(CoCreatedProjectsView.createFirstKey));
    expect(mockNavigate).toHaveBeenCalledWith("CreateProject");
  });

  test("un invitado ve el aviso y puede ir a crear su cuenta", () => {
    mockSessionOver = { hasAccount: false, isGuest: true };
    const mine = jest.fn();
    setup({ mine });
    fireEvent.press(screen.getByTestId(K.signInKey));
    expect(mockSignIn).toHaveBeenCalled();
    expect(mine).not.toHaveBeenCalled();
  });

  test("si falla la carga ofrece reintentar", async () => {
    const mine = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue([ownProject({ title: "Huerta" })]);
    setup({ mine });
    fireEvent.press(await screen.findByTestId(K.retryKey));
    expect(await screen.findByText("Huerta")).toBeTruthy();
  });
});

describe("Otros proyectos", () => {
  const openOthers = () => fireEvent.press(screen.getByTestId(`${K.tabsKey}.others`));

  test("«Activos» muestra donde colabora (no los propios) y marca los cerrados", async () => {
    setup({
      mine: async () => [ownProject({ id: "mio" }), ownProject({ id: "ajeno", ownerId: "u9", title: "App del bus", status: "closed" })],
    });
    await screen.findByTestId("myProjectCard.mio");
    openOthers();
    expect(await screen.findByText("App del bus")).toBeTruthy();
    expect(screen.queryByTestId("myProjectCard.mio")).toBeNull();
    expect(screen.getByTestId("myProjectCard.ajeno.status")).toHaveTextContent("Cerrado");
    expect(screen.getByTestId("myProjectCard.ajeno.note")).toHaveTextContent("Colaborando");
    fireEvent.press(screen.getByTestId("myProjectCard.ajeno"));
    expect(mockNavigate).toHaveBeenCalledWith("ProjectInfo", { projectId: "ajeno" });
  });

  test("sin colaboraciones ofrece explorar", async () => {
    setup();
    await screen.findByTestId(CoCreatedProjectsView.createFirstKey);
    openOthers();
    fireEvent.press(await screen.findByTestId(OtherProjectsView.exploreKey));
    expect(mockNavigate).toHaveBeenCalledWith("Tabs", { screen: "Explore" });
  });

  test("«Pendientes» lista las postulaciones sin respuesta y abre su detalle", async () => {
    setup({ requestsOf: async () => [request("pA"), request("pB", "rejected")] });
    await screen.findByTestId(CoCreatedProjectsView.createFirstKey);
    openOthers();
    fireEvent.press(await screen.findByLabelText("Pendientes (1)"));
    expect(await screen.findByText("Proyecto pA")).toBeTruthy();
    expect(screen.queryByText("Proyecto pB")).toBeNull();
    expect(screen.getByTestId("myProjectCard.pA.note")).toHaveTextContent("Pendiente");
    fireEvent.press(screen.getByTestId("myProjectCard.pA"));
    expect(mockNavigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "pA" });
  });

  test("«Invitaciones» muestra cuántas hay y la lista para responderlas", async () => {
    setup({ pendingFor: async () => [invitation("pX")] });
    await screen.findByTestId(CoCreatedProjectsView.createFirstKey);
    openOthers();
    fireEvent.press(await screen.findByLabelText("Invitaciones (1)"));
    expect(await screen.findByTestId("invitation.i-pX.accept")).toBeTruthy();
  });

  test("un invitado ve sus Guardados y el aviso en las demás secciones", async () => {
    mockSessionOver = { hasAccount: false, isGuest: true };
    setup();
    openOthers();
    expect(await screen.findByTestId(OtherProjectsView.signInKey)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Guardados"));
    expect(await screen.findByText("Aún no guardas proyectos")).toBeTruthy();
  });
});
