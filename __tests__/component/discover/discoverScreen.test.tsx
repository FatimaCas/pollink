import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import React from "react";
import { Modal } from "react-native";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import DiscoverScreen from "@/src/features/discover/presentation/screens/DiscoverScreen";
import { FeedModePicker } from "@/src/features/discover/presentation/components/FeedModePicker";
import { FilterBar } from "@/src/features/discover/presentation/components/FilterBar";
import { FilterSheet } from "@/src/features/discover/presentation/components/FilterSheet";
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

const options = {
  careers: [{ key: "gastronomia", label: "Gastronomía", count: 2 }],
  skills: [{ key: "postres", label: "Postres", count: 1 }],
};

function setup(repo: Partial<DiscoverRepository>) {
  const c = new Container().register(
    TOKENS.DiscoverRepo,
    fake<DiscoverRepository>({ savedIds: async () => [], filterOptions: async () => options, ...repo }, "DiscoverRepo"),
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

test("el feed vacío sin filtros no ofrece la barra de filtros", async () => {
  setup({ feedPage: async () => ({ projects: [], total: 0 }) });
  expect(await screen.findByText("No hay proyectos disponibles")).toBeTruthy();
  expect(screen.queryByTestId(FilterBar.openKey)).toBeNull();
});

test("si falla la carga ofrece reintentar y se recupera", async () => {
  const feedPage = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue({ projects: [project({ title: "Fresitas" })], total: 1 });
  setup({ feedPage });
  expect(await screen.findByText("sin red")).toBeTruthy();
  fireEvent.press(screen.getByTestId(DiscoverScreen.retryKey));
  expect(await screen.findByText("Fresitas")).toBeTruthy();
});

test("filtrar: la hoja muestra cuántos proyectos dará; la barra solo dice cuántos filtros hay", async () => {
  const feedPage = jest.fn(async ({ filter }) =>
    filter.onlyOpen ? { projects: [project({ title: "Fresitas abierto" })], total: 1 } : { projects: [project({ title: "Todos" })], total: 5 },
  );
  setup({ feedPage });
  await screen.findByText("Todos");
  fireEvent.press(screen.getByTestId(FilterBar.openKey));
  await waitFor(() => expect(screen.getByText("Ver 5 proyectos")).toBeTruthy());
  fireEvent(await screen.findByTestId(FilterSheet.openOnlyKey), "valueChange", true);
  await waitFor(() => expect(screen.getByText("Ver 1 proyecto")).toBeTruthy());
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  expect(await screen.findByText("Fresitas abierto")).toBeTruthy();
  expect(screen.getByText("Filtros (1)")).toBeTruthy();
  expect(screen.getByTestId(FilterBar.totalKey).props.children).toBe("1 proyecto");
  // Los filtros puestos ya no se listan en la barra, sino en la hoja.
  expect(screen.queryByText("Solo abiertos")).toBeNull();
});

const twoCareers = {
  careers: [
    { key: "gastronomia", label: "Gastronomía", count: 2 },
    { key: "biologia", label: "Biología", count: 1 },
  ],
  skills: [{ key: "postres", label: "Postres", count: 1 }],
};

test("se eligen varias carreras y los filtros activos se ven dentro de la hoja", async () => {
  const feedPage = jest.fn(async () => ({ projects: [project({ title: "Todos" })], total: 5 }));
  setup({ feedPage, filterOptions: async () => twoCareers });
  await screen.findByText("Todos");
  fireEvent.press(screen.getByTestId(FilterBar.openKey));
  fireEvent.press(await screen.findByTestId(`${FilterSheet.careerKey}.gastronomia`));
  fireEvent.press(screen.getByTestId(`${FilterSheet.careerKey}.biologia`));
  // La lista de activos está en el `Modal` de la hoja.
  const sheet = within(screen.UNSAFE_getByType(Modal));
  expect(await sheet.findByText("2 filtros activos")).toBeTruthy();
  expect(sheet.getByTestId(`${FilterSheet.activeKey}.career.gastronomia`)).toBeTruthy();
  expect(sheet.getByTestId(`${FilterSheet.activeKey}.career.biologia`)).toBeTruthy();
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  await waitFor(() =>
    expect(feedPage).toHaveBeenLastCalledWith({ filter: { careers: ["gastronomia", "biologia"], skills: [], onlyOpen: false }, limit: 10, offset: 0 }),
  );
  expect(await screen.findByText("Filtros (2)")).toBeTruthy();
});

test("quitar un filtro activo deja los demás", async () => {
  const feedPage = jest.fn(async () => ({ projects: [project({ title: "Todos" })], total: 5 }));
  setup({ feedPage, filterOptions: async () => twoCareers });
  await screen.findByText("Todos");
  fireEvent.press(screen.getByTestId(FilterBar.openKey));
  fireEvent.press(await screen.findByTestId(`${FilterSheet.careerKey}.gastronomia`));
  fireEvent.press(screen.getByTestId(`${FilterSheet.careerKey}.biologia`));
  fireEvent(screen.getByTestId(FilterSheet.openOnlyKey), "valueChange", true);
  expect(await screen.findByText("3 filtros activos")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Quitar filtro Gastronomía"));
  expect(await screen.findByText("2 filtros activos")).toBeTruthy();
  expect(screen.queryByTestId(`${FilterSheet.activeKey}.career.gastronomia`)).toBeNull();
  expect(screen.getByTestId(`${FilterSheet.activeKey}.career.biologia`)).toBeTruthy();
  expect(screen.getByTestId(`${FilterSheet.activeKey}.open.open`)).toBeTruthy();
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  await waitFor(() =>
    expect(feedPage).toHaveBeenLastCalledWith({ filter: { careers: ["biologia"], skills: [], onlyOpen: true }, limit: 10, offset: 0 }),
  );
});

test("sin coincidencias ofrece «Limpiar filtros» y vuelve al feed completo", async () => {
  const feedPage = jest.fn(async ({ filter }) =>
    filter.onlyOpen ? { projects: [], total: 0 } : { projects: [project({ title: "Todos" })], total: 1 },
  );
  setup({ feedPage });
  await screen.findByText("Todos");
  fireEvent.press(screen.getByTestId(FilterBar.openKey));
  fireEvent(await screen.findByTestId(FilterSheet.openOnlyKey), "valueChange", true);
  await waitFor(() => expect(screen.getByText("Sin proyectos")).toBeTruthy());
  // «Ver proyectos» está desactivado cuando daría 0, así que se aplica por otra vía:
  // quitar el chip y volver a poner el filtro no es posible sin resultados.
  fireEvent.press(screen.getByTestId(FilterSheet.clearKey));
  await waitFor(() => expect(screen.getByText("Ver 1 proyecto")).toBeTruthy());
});
