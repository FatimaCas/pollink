import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import React from "react";

import { DummyData } from "@/src/core/data/dummyData";
import { createLocalContainer } from "@/src/core/di/localContainer";
import { TABLES } from "@/src/core/roble/tables";
import ReviewTeamScreen from "@/src/features/reviews/presentation/screens/ReviewTeamScreen";
import { renderScreen } from "../../support/renderScreen";

// Contra el contenedor en memoria. p_3 (EcoRutas) es de Carla y está cerrado;
// p_1 (Fresitas) es de Ana y sigue abierto. Cada prueba agrega el equipo.
let mockUser = { userId: "u_carla", name: "Carla", email: "carla@demo.com", isAnonymous: false };
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession({ user: mockUser, currentUser: () => mockUser }),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
let mockProjectId = "p_3";
const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: { projectId: mockProjectId } }),
  useNavigation: () => ({ navigate: jest.fn(), goBack: mockGoBack, addListener: () => () => {}, setOptions: () => {} }),
}));

function setup({ projectId = "p_3", userId = "u_carla" } = {}) {
  mockProjectId = projectId;
  mockUser = { ...mockUser, userId };
  const data = new DummyData({ latencyMs: 0 });
  data.session = { userId };
  const container = createLocalContainer(data);
  data.table(TABLES.profile).push(
    { _id: "pf_beto", _owner: "u_beto", name: "Beto Ramirez", career: {}, skills: "[]" },
    { _id: "pf_ana", _owner: "u_ana", name: "Ana Torres", career: {}, skills: "[]" },
  );
  data.table(TABLES.projectMember).push(
    { _id: "m_b", project_id: "p_3", user_id: "u_beto", role: { name: "collaborator" }, status: "active" },
    { _id: "m_a", project_id: "p_3", user_id: "u_ana", role: { name: "collaborator" }, status: "left" },
    { _id: "m_b1", project_id: "p_1", user_id: "u_beto", role: { name: "collaborator" }, status: "active" },
  );
  data.table(TABLES.task).push({ _id: "t1", project_id: "p_3", title: "Mapa", status: "done", assignee_id: "u_beto", checklist: "[]" });
  renderScreen(ReviewTeamScreen, container);
  return data;
}

beforeEach(() => mockGoBack.mockClear());

test("lista a quienes estuvieron, con lo que hicieron, y cuántas reseñas faltan", async () => {
  setup();
  expect(await screen.findByTestId("reviewTeam.u_beto.name")).toHaveTextContent("Beto Ramirez");
  expect(await screen.findByTestId("reviewTeam.u_beto.facts")).toHaveTextContent("Terminó 1 tarea");
  expect(screen.getByTestId("reviewTeam.u_ana.facts")).toHaveTextContent("Ya no está en el proyecto · Terminó 0 tareas");
  expect(screen.getByTestId(ReviewTeamScreen.progressKey)).toHaveTextContent("0 de 2 reseñadas");
  // No se reseña al creador.
  expect(screen.queryByTestId("reviewTeam.u_carla")).toBeNull();
});

test("escribir y guardar crea la reseña firmada por el creador", async () => {
  const data = setup();
  const save = await screen.findByTestId("reviewTeam.u_beto.save");
  expect(save.props.accessibilityState?.disabled).toBe(true);
  fireEvent.changeText(screen.getByTestId("reviewTeam.u_beto.input"), "Cumplió todo y documentó cada puesto.");
  expect(screen.getByTestId("reviewTeam.u_beto.count")).toHaveTextContent("37/500");
  fireEvent.press(screen.getByTestId("reviewTeam.u_beto.save"));

  expect(await screen.findByTestId("reviewTeam.u_beto.body")).toHaveTextContent("Cumplió todo y documentó cada puesto.");
  expect(screen.getByTestId(ReviewTeamScreen.progressKey)).toHaveTextContent("1 de 2 reseñadas");
  expect(data.table(TABLES.memberReview)).toEqual([
    expect.objectContaining({ _owner: "u_carla", project_id: "p_3", reviewee_id: "u_beto", body: "Cumplió todo y documentó cada puesto." }),
  ]);
});

test("una reseña guardada se puede editar sin duplicarla", async () => {
  const data = setup();
  data.table(TABLES.memberReview).push({
    _id: "rv_1", _owner: "u_carla", project_id: "p_3", reviewee_id: "u_beto", body: "Bien.", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z",
  });
  fireEvent.press(await screen.findByTestId("reviewTeam.u_beto.edit"));
  expect(screen.getByTestId("reviewTeam.u_beto.input").props.value).toBe("Bien.");
  fireEvent.changeText(screen.getByTestId("reviewTeam.u_beto.input"), "Muy bien: cumplió antes de tiempo.");
  fireEvent.press(screen.getByTestId("reviewTeam.u_beto.save"));
  expect(await screen.findByTestId("reviewTeam.u_beto.body")).toHaveTextContent("Muy bien: cumplió antes de tiempo.");
  expect(data.table(TABLES.memberReview)).toHaveLength(1);
});

test("cancelar la edición deja la reseña como estaba", async () => {
  const data = setup();
  data.table(TABLES.memberReview).push({
    _id: "rv_1", _owner: "u_carla", project_id: "p_3", reviewee_id: "u_beto", body: "Bien.", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z",
  });
  fireEvent.press(await screen.findByTestId("reviewTeam.u_beto.edit"));
  fireEvent.changeText(screen.getByTestId("reviewTeam.u_beto.input"), "Otra cosa");
  fireEvent.press(screen.getByTestId("reviewTeam.u_beto.cancel"));
  expect(screen.getByTestId("reviewTeam.u_beto.body")).toHaveTextContent("Bien.");
});

test("con el proyecto abierto todavía no se puede reseñar", async () => {
  setup({ projectId: "p_1", userId: "u_ana" });
  expect(await screen.findByText("Podrás reseñar al equipo cuando cierres el proyecto.")).toBeTruthy();
  expect(screen.queryByTestId("reviewTeam.u_beto")).toBeNull();
});

test("quien no es el creador no puede reseñar", async () => {
  setup({ userId: "u_beto" });
  expect(await screen.findByText("Solo el creador del proyecto puede reseñar al equipo.")).toBeTruthy();
});

test("«Terminar más tarde» vuelve atrás", async () => {
  setup();
  fireEvent.press(await screen.findByTestId(ReviewTeamScreen.doneKey));
  await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
});
