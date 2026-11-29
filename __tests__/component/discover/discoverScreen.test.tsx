import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { NO_FILTER } from "@/src/features/discover/domain/entities/ProjectFilter";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import DiscoverScreen from "@/src/features/discover/presentation/screens/DiscoverScreen";
import { FeedModePicker } from "@/src/features/discover/presentation/components/FeedModePicker";
import { fake } from "../../support/fake";
import { project } from "../../support/discoverFixtures";
import { renderScreen } from "../../support/renderScreen";

const mockNavigate = jest.fn();
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession(),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate, addListener: () => () => {}, setOptions: () => {} }),
}));

function setup(repo: Partial<DiscoverRepository>) {
  const c = new Container().register(
    TOKENS.DiscoverRepo,
    fake<DiscoverRepository>({ savedIds: async () => [], ...repo }, "DiscoverRepo"),
  );
  return renderScreen(DiscoverScreen, c);
}

beforeEach(() => mockNavigate.mockClear());

test("muestra el logo y las tarjetas, sin saludo, y abre el proyecto al tocar una", async () => {
  setup({ feedPage: async () => ({ projects: [project({ id: "a", title: "Fresitas" })], total: 1 }) });
  expect(await screen.findByText("Fresitas")).toBeTruthy();
  expect(within(screen.getByTestId("tabHeader")).getByText("Descubrir")).toBeTruthy();
  expect(screen.getByTestId("tabHeader.logo")).toBeTruthy();
  // Ajustes está en la cabecera de todas las pestañas, no solo en Perfil.
  fireEvent.press(within(screen.getByTestId("tabHeader")).getByLabelText("Ajustes"));
  expect(mockNavigate).toHaveBeenCalledWith("Settings");
  expect(screen.queryByText(/^Hola/)).toBeNull();
  fireEvent.press(screen.getByTestId("projectCard.a"));
  expect(mockNavigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "a" });
});

test("la tarjeta lleva la información de la de Imker: carreras, título, habilidades y descripción", async () => {
  const p = project({
    id: "a",
    title: "Fresitas",
    jobs: ["Gastronomía", "Administración"],
    skills: ["Postres", "Costos"],
    description: "Restaurante de fresas con crema",
  });
  setup({ feedPage: async () => ({ projects: [p], total: 1 }) });
  await screen.findByText("Fresitas");
  expect(screen.getByTestId("projectCard.a.jobs")).toHaveTextContent("Gastronomía · Administración");
  // Solo las etiquetas, sin el rótulo «Habilidades requeridas».
  expect(screen.getByTestId("projectCard.a.skills")).toHaveTextContent("PostresCostos");
  expect(screen.queryByText("Habilidades requeridas")).toBeNull();
  expect(screen.getByTestId("projectCard.a.description")).toHaveTextContent("Restaurante de fresas con crema");
  // Sin «Leer más»: la tarjeta entera abre el proyecto.
  expect(screen.queryByText("Leer más")).toBeNull();
});

test("el feed pagina: cada página ocupa el 92 % del alto y cerca del final pide más", async () => {
  const first = Array.from({ length: 10 }, (_, i) => project({ id: `p${i}`, title: `Proyecto ${i}` }));
  const feedPage = jest
    .fn()
    .mockResolvedValueOnce({ projects: first, total: 11 })
    .mockResolvedValueOnce({ projects: [project({ id: "p10", title: "Proyecto 10" })], total: 11 });
  setup({ feedPage });
  await screen.findByText("Proyecto 0");
  // El paginador mide su alto y ajusta el salto entre páginas.
  fireEvent(screen.getByTestId(`${DiscoverScreen.feedKey}.viewport`), "layout", { nativeEvent: { layout: { height: 500 } } });
  const feed = screen.getByTestId(DiscoverScreen.feedKey);
  expect(feed.props.snapToInterval).toBe(460);
  fireEvent(feed, "viewableItemsChanged", { viewableItems: [{ index: 7, isViewable: true }], changed: [] });
  await waitFor(() => expect(feedPage).toHaveBeenLastCalledWith({ filter: expect.anything(), limit: 10, offset: 10 }));
});

test("el feed vacío ofrece recargar", async () => {
  const feedPage = jest.fn().mockResolvedValueOnce({ projects: [], total: 0 }).mockResolvedValue({ projects: [project({ title: "Fresitas" })], total: 1 });
  setup({ feedPage });
  fireEvent.press(await screen.findByTestId(DiscoverScreen.reloadKey));
  expect(await screen.findByText("Fresitas")).toBeTruthy();
});

test("el marcador guarda el proyecto", async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  setup({ feedPage: async () => ({ projects: [project({ id: "a" })], total: 1 }), save });
  fireEvent.press(await screen.findByTestId("projectCard.a.save"));
  await waitFor(() => expect(save).toHaveBeenCalledWith({ userId: "u2", projectId: "a" }));
});

test("el selector de modo reordena: «Destacados» pone primero el de más avance", async () => {
  const projects = [project({ id: "low", title: "Bajo", progress: 5 }), project({ id: "high", title: "Alto", progress: 95 })];
  setup({ feedPage: async () => ({ projects, total: 2 }) });
  await screen.findByText("Bajo");
  fireEvent.press(screen.getByTestId(FeedModePicker.buttonKey));
  fireEvent.press(await screen.findByTestId(`${FeedModePicker.buttonKey}.featured`));
  const titles = screen.getAllByText(/^(Bajo|Alto)$/).map((n) => n.props.children);
  expect(titles).toEqual(["Alto", "Bajo"]);
});

test("Descubrir solo tiene el selector de modo: buscar y filtrar es de Explorar", async () => {
  const feedPage = jest.fn(async () => ({ projects: [project({ title: "Fresitas" })], total: 1 }));
  setup({ feedPage });
  await screen.findByText("Fresitas");
  expect(screen.getByTestId(FeedModePicker.buttonKey)).toBeTruthy();
  expect(screen.queryByLabelText(/^Filtros/)).toBeNull();
  expect(feedPage).toHaveBeenCalledWith({ filter: NO_FILTER, limit: 10, offset: 0 });
});

test("si falla la carga ofrece reintentar y se recupera", async () => {
  const feedPage = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue({ projects: [project({ title: "Fresitas" })], total: 1 });
  setup({ feedPage });
  expect(await screen.findByText("sin red")).toBeTruthy();
  fireEvent.press(screen.getByTestId(DiscoverScreen.retryKey));
  expect(await screen.findByText("Fresitas")).toBeTruthy();
});
