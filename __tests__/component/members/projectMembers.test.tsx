import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { TaskRepository } from "@/src/features/tasks/domain/repositories/TaskRepository";
import { MembersRepository } from "@/src/features/members/domain/repositories/MembersRepository";
import { FollowRepository } from "@/src/features/follows/domain/repositories/FollowRepository";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { ProjectMembersTab } from "@/src/features/members/presentation/screens/ProjectMembersScreen";
import { profile } from "../../support/profileFixtures";
import { fake } from "../../support/fake";
import { renderScreen } from "../../support/renderScreen";

let mockGuest = false;
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  useSession: () => ({
    currentUser: () => (mockGuest ? { userId: "g1", name: "", email: "", isAnonymous: true } : { userId: "u2", name: "Yo", email: "y@x.co", isAnonymous: false }),
    ensureLoggedIn: () => true,
  }),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: { projectId: "p1" } }),
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, addListener: () => () => {}, setOptions: () => {} }),
}));

const members = [
  { userId: "u1", role: "owner" as const, joinedAt: new Date(2026, 9, 1) },
  { userId: "u2", role: "collaborator" as const, joinedAt: new Date(2026, 9, 2) },
];

function setup(
  repo: Partial<MembersRepository>,
  tasks: Partial<TaskRepository> = {},
  names: Record<string, string> = {},
  getProfileOf?: ProfileRepository["getProfileOf"],
  follows: Partial<FollowRepository> = {},
) {
  const c = new Container();
  c.register(TOKENS.TaskRepo, fake<TaskRepository>(tasks, "TaskRepo"));
  c.register(TOKENS.MembersRepo, fake<MembersRepository>(repo, "MembersRepo"));
  c.register(TOKENS.FollowRepo, fake<FollowRepository>({ followingIds: async () => [], ...follows }, "FollowRepo"));
  c.register(TOKENS.ProfileRepo, fake<ProfileRepository>({ getPeopleOf: async () => Object.fromEntries(Object.entries(names).map(([id, name]) => [id, { name, photo: null }])), ...(getProfileOf && { getProfileOf }) }, "ProfileRepo"));
  return renderScreen(() => <ProjectMembersTab projectId="p1" />, c);
}

beforeEach(() => {
  mockGuest = false;
  mockNavigate.mockClear();
  mockGoBack.mockClear();
});

// Confirma en el diálogo abierto y espera a que la acción termine.
async function confirmDialog() {
  fireEvent.press(await screen.findByTestId("members.confirm.confirm"));
  await act(async () => {});
}

test("lista a los miembros con papel y fecha, y marca «Tú»", async () => {
  setup({ activeMembers: async () => members });
  expect(await screen.findByText("2 miembros")).toBeTruthy();
  expect(screen.getByTestId("members.row.u1.name").props.children).toBe("Otra persona");
  expect(screen.getByTestId("members.row.u1.role")).toHaveTextContent(/Creador$/);
  expect(screen.getByTestId("members.row.u1.since")).toHaveTextContent("desde 1 oct 2026");
  expect(screen.getByTestId("members.row.u2.role")).toHaveTextContent(/Colaborador$/);
  expect(screen.getByTestId("members.row.u2.name").props.children).toBe("Tú");
  // La cabecera resume los papeles.
  expect(screen.getByText("1 creador · 1 colaborador")).toBeTruthy();
});

test("muestra el nombre de los demás cuando llega del directorio", async () => {
  setup({ activeMembers: async () => members }, {}, { u1: "Ifeoma Zuluaga" });
  await waitFor(() => expect(screen.getByTestId("members.row.u1.name").props.children).toBe("Ifeoma Zuluaga"));
  expect(screen.getByTestId("members.row.u2.name").props.children).toBe("Tú");
});

test("pone la carrera bajo el nombre y, si el perfil falla, deja la fila sin ella", async () => {
  setup({ activeMembers: async () => members }, {}, {}, async (userId) => {
    if (userId === "u1") return profile({ userId, career: { program: "Ingeniería Acústica", institution: "Uninorte" } });
    throw new Error("sin red");
  });
  await waitFor(() => expect(screen.getByTestId("members.row.u1.career")).toHaveTextContent("Ingeniería Acústica"));
  expect(screen.queryByTestId("members.row.u2.career")).toBeNull();
  expect(screen.getByTestId("members.row.u2.since")).toHaveTextContent("desde 2 oct 2026");
});

test("un invitado ve la lista de miembros, sin «Salir» ni «Quitar»", async () => {
  mockGuest = true;
  setup({ activeMembers: async () => members });
  expect(await screen.findByText("2 miembros")).toBeTruthy();
  expect(screen.getByTestId("members.row.u1.name").props.children).toBe("Otra persona");
  expect(screen.queryByText("Salir del proyecto")).toBeNull();
  expect(screen.queryByLabelText("Quitar del proyecto")).toBeNull();
});

test("«Seguir» no sale en la fila propia y cambia a «Siguiendo» al tocarlo", async () => {
  const follow = jest.fn(async () => {});
  setup({ activeMembers: async () => members }, {}, {}, undefined, { follow });
  await screen.findByText("2 miembros");
  expect(screen.queryByTestId("members.follow.u2")).toBeNull();
  expect(screen.queryByTestId("members.followSoon")).toBeNull();
  fireEvent.press(screen.getByTestId("members.follow.u1"));
  await waitFor(() => expect(screen.getByText("Siguiendo")).toBeTruthy());
  expect(follow).toHaveBeenCalledWith({ followerId: "u2", followedId: "u1" });
});

test("si seguir falla, vuelve a «Seguir» y avisa", async () => {
  setup({ activeMembers: async () => members }, {}, {}, undefined, {
    follow: async () => {
      throw new Error("sin red");
    },
  });
  await screen.findByText("2 miembros");
  fireEvent.press(screen.getByTestId("members.follow.u1"));
  expect(await screen.findByTestId("members.followError")).toBeTruthy();
  expect(screen.getByText("Seguir")).toBeTruthy();
});

test("un invitado ve «Seguir» pero no se guarda nada", async () => {
  mockGuest = true;
  const follow = jest.fn(async () => {});
  setup({ activeMembers: async () => members }, {}, {}, undefined, { follow });
  await screen.findByText("2 miembros");
  fireEvent.press(screen.getByTestId("members.follow.u1"));
  expect(follow).not.toHaveBeenCalled();
});

test("tocar una fila abre el perfil de esa persona", async () => {
  setup({ activeMembers: async () => members });
  fireEvent.press(await screen.findByTestId("members.row.u1"));
  expect(mockNavigate).toHaveBeenCalledWith("PersonProfile", { userId: "u1", projectId: "p1" });
});

test("si falla la carga ofrece reintentar y se recupera", async () => {
  const activeMembers = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue(members);
  setup({ activeMembers });
  fireEvent.press(await screen.findByText("Reintentar"));
  await waitFor(() => expect(screen.getByText("2 miembros")).toBeTruthy());
});

test("sin miembros muestra el vacío", async () => {
  setup({ activeMembers: async () => [] });
  expect(await screen.findByText("Aún no hay miembros en este proyecto.")).toBeTruthy();
});

describe("salir y quitar (D3)", () => {

  test("un colaborador puede salir, no quitar; sale, libera sus tareas y vuelve atrás", async () => {
    const leave = jest.fn().mockResolvedValue(undefined);
    const release = jest.fn().mockResolvedValue(1);
    setup({ activeMembers: async () => members, leave }, { releaseUnfinishedTasks: release });
    fireEvent.press(await screen.findByTestId("members.leave"));
    expect(screen.queryByTestId("members.remove.u1")).toBeNull();
    expect(screen.getByText("Tus tareas sin terminar quedarán libres. Las terminadas se conservan a tu nombre.")).toBeTruthy();
    await confirmDialog();
    expect(leave).toHaveBeenCalledWith({ projectId: "p1", userId: "u2" });
    expect(release).toHaveBeenCalledWith({ projectId: "p1", userId: "u2" });
    expect(mockGoBack).toHaveBeenCalled();
  });

  test("si salir falla avisa y no vuelve atrás ni libera tareas", async () => {
    const release = jest.fn();
    setup(
      { activeMembers: async () => members, leave: jest.fn().mockRejectedValue(new Error("sin red")) },
      { releaseUnfinishedTasks: release },
    );
    fireEvent.press(await screen.findByTestId("members.leave"));
    await confirmDialog();
    // El motivo se queda en el diálogo, que sigue abierto para reintentar.
    expect(await screen.findByTestId("members.confirm.error")).toHaveTextContent("sin red");
    expect(screen.getByTestId("members.confirm.confirm")).toHaveTextContent("Reintentar");
    expect(release).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("el creador ve «Quitar» en los demás, no «Salir»; quita, libera y actualiza la lista", async () => {
    const asCreator = [
      { userId: "u2", role: "owner" as const, joinedAt: new Date(2026, 9, 1) },
      { userId: "u3", role: "collaborator" as const, joinedAt: new Date(2026, 9, 3) },
    ];
    const remove = jest.fn().mockResolvedValue(undefined);
    const release = jest.fn().mockResolvedValue(0);
    setup({ activeMembers: async () => asCreator, remove }, { releaseUnfinishedTasks: release });
    expect(await screen.findByText("2 miembros")).toBeTruthy();
    expect(screen.queryByTestId("members.leave")).toBeNull();
    expect(screen.queryByTestId("members.remove.u2")).toBeNull();
    fireEvent.press(screen.getByTestId("members.remove.u3"));
    await confirmDialog();
    expect(remove).toHaveBeenCalledWith({ projectId: "p1", memberUserId: "u3", requestedBy: "u2" });
    expect(release).toHaveBeenCalledWith({ projectId: "p1", userId: "u3" });
    await waitFor(() => expect(screen.getByText("1 miembro")).toBeTruthy());
  });

  test("cancelar el diálogo no hace nada", async () => {
    const leave = jest.fn();
    setup({ activeMembers: async () => members, leave });
    fireEvent.press(await screen.findByTestId("members.leave"));
    fireEvent.press(await screen.findByTestId("members.confirm.cancel"));
    await act(async () => {});
    expect(leave).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("un colaborador no ve «Quitar» en nadie", async () => {
    setup({ activeMembers: async () => members });
    await screen.findByText("2 miembros");
    expect(screen.queryByTestId("members.remove.u1")).toBeNull();
  });
});
