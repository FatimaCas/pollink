import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import ProjectsScreen from "@/src/features/projects/presentation/screens/ProjectsScreen";
import { project } from "../../support/discoverFixtures";
import { fake } from "../../support/fake";
import { renderScreen } from "../../support/renderScreen";

const mockNavigate = jest.fn();
let mockSessionOver: Record<string, unknown> = {};
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession(mockSessionOver),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate, addListener: () => () => {}, setOptions: () => {} }),
}));

function setup(repo: Partial<DiscoverRepository>) {
  const c = new Container()
    .register(TOKENS.DiscoverRepo, fake<DiscoverRepository>(repo, "DiscoverRepo"))
    // «Mis proyectos» (C3) también carga al montar la pestaña.
    .register(TOKENS.ProjectRepo, fake<ProjectRepository>({ getProjectsOfPerson: async () => [], getProjects: async () => [] }, "ProjectRepo"))
    .register(TOKENS.InvitationRepo, fake<InvitationRepository>({ pendingFor: async () => [] }, "InvitationRepo"))
    .register(TOKENS.JoinRequestRepo, fake<JoinRequestRepository>({ pendingCount: async () => 0, requestsOf: async () => [] }, "JoinRequestRepo"));
  return renderScreen(ProjectsScreen, c);
}

// «Otros proyectos» → «Guardados».
async function openSaved() {
  fireEvent.press(screen.getByTestId(`${ProjectsScreen.tabsKey}.others`));
  fireEvent.press(await screen.findByLabelText("Guardados"));
}

beforeEach(() => {
  mockNavigate.mockClear();
  mockSessionOver = {};
});

test("«Guardados» se abre desde «Otros proyectos»", async () => {
  setup({ savedProjects: async () => [] });
  expect(screen.getByTestId(`${ProjectsScreen.tabsKey}.mine`)).toBeTruthy();
  expect(screen.getByTestId(`${ProjectsScreen.tabsKey}.others`)).toBeTruthy();
  // «Guardados» vive dentro de «Otros proyectos» (Guardados · Pendientes · Activos · Invitaciones).
  await openSaved();
  expect(await screen.findByText("Aún no guardas proyectos")).toBeTruthy();
});

test("lista los guardados y abre el proyecto al tocar", async () => {
  setup({ savedProjects: async () => [project({ id: "a", title: "Fresitas" })] });
  await openSaved();
  expect(await screen.findByText("Fresitas")).toBeTruthy();
  fireEvent.press(screen.getByTestId("saved.card.a"));
  expect(mockNavigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "a" });
});

test("usa la misma tarjeta que el resto de Proyectos: miembros, estado y marcador", async () => {
  setup({ savedProjects: async () => [project({ id: "a", title: "Fresitas", memberCount: 3 })] });
  await openSaved();
  expect(await screen.findByTestId("saved.card.a.members")).toHaveTextContent("3 Miembros");
  expect(screen.getByTestId("saved.card.a.status")).toHaveTextContent("Abierto");
  expect(screen.getByLabelText("Quitar de guardados")).toBeTruthy();
});

test("quitar un guardado lo saca de la lista al instante", async () => {
  const unsave = jest.fn().mockResolvedValue(undefined);
  setup({ savedProjects: async () => [project({ id: "a", title: "Fresitas" })], unsave });
  await openSaved();
  fireEvent.press(await screen.findByTestId("saved.card.a.save"));
  await waitFor(() => expect(screen.queryByText("Fresitas")).toBeNull());
  expect(unsave).toHaveBeenCalledWith({ userId: "u2", projectId: "a" });
  expect(await screen.findByText("Aún no guardas proyectos")).toBeTruthy();
});

test("si falla al quitar, el proyecto vuelve a la lista", async () => {
  const unsave = jest.fn().mockRejectedValue(new Error("sin red"));
  setup({ savedProjects: async () => [project({ id: "a", title: "Fresitas" })], unsave });
  await openSaved();
  fireEvent.press(await screen.findByTestId("saved.card.a.save"));
  expect(await screen.findByText("Fresitas")).toBeTruthy();
});

test("si falla la carga ofrece reintentar", async () => {
  const savedProjects = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue([project({ title: "Fresitas" })]);
  setup({ savedProjects });
  await openSaved();
  fireEvent.press(await screen.findByTestId("saved.retry"));
  expect(await screen.findByText("Fresitas")).toBeTruthy();
});

test("sin sesión muestra el vacío sin leer nada", async () => {
  mockSessionOver = { user: null, currentUser: () => null };
  const savedProjects = jest.fn();
  setup({ savedProjects });
  await openSaved();
  expect(await screen.findByText("Aún no guardas proyectos")).toBeTruthy();
  expect(savedProjects).not.toHaveBeenCalled();
});
