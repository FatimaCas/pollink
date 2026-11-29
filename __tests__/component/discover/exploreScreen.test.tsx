import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import React from "react";
import { Modal } from "react-native";

import { Container } from "@/src/core/di/container";
import { TOKENS } from "@/src/core/di/tokens";
import { DiscoverRepository } from "@/src/features/discover/domain/repositories/DiscoverRepository";
import { NO_FILTER } from "@/src/features/discover/domain/entities/ProjectFilter";
import { FilterButton } from "@/src/features/discover/presentation/components/FilterButton";
import { FilterSheet } from "@/src/features/discover/presentation/components/FilterSheet";
import ExploreScreen from "@/src/features/discover/presentation/screens/ExploreScreen";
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
  careers: [
    { key: "gastronomia", label: "Gastronomía", count: 2 },
    { key: "biologia", label: "Biología", count: 1 },
  ],
  skills: [{ key: "postres", label: "Postres", count: 1 }],
};

function setup(repo: Partial<DiscoverRepository>) {
  const c = new Container().register(
    TOKENS.DiscoverRepo,
    fake<DiscoverRepository>({ savedIds: async () => [], filterOptions: async () => options, ...repo }, "DiscoverRepo"),
  );
  return renderScreen(ExploreScreen, c);
}

const page = (titles: string[]) => ({ projects: titles.map((t) => project({ id: t, title: t })), total: titles.length });

beforeEach(() => mockNavigate.mockClear());

test("en reposo muestra la abeja y no busca; la búsqueda y el botón de filtros van en la misma fila", async () => {
  const searchPage = jest.fn();
  setup({ searchPage });
  expect(screen.getByTestId(ExploreScreen.idleKey)).toBeTruthy();
  // La cabecera común: «Explorar» y el logo en la misma fila.
  expect(within(screen.getByTestId("tabHeader")).getByText("Explorar")).toBeTruthy();
  expect(screen.getByTestId("tabHeader.logo")).toBeTruthy();
  expect(screen.getByTestId(ExploreScreen.searchKey)).toBeTruthy();
  expect(screen.getByLabelText("Filtros")).toBeTruthy();
  // Ya no hay chips de categorías.
  expect(screen.queryByText("Todos")).toBeNull();
  expect(searchPage).not.toHaveBeenCalled();
});

test("escribir busca por texto y tocar un resultado abre el proyecto", async () => {
  const searchPage = jest.fn().mockResolvedValue({ projects: [project({ id: "a", title: "Fresitas" })], total: 1 });
  setup({ searchPage });
  fireEvent.changeText(screen.getByTestId(ExploreScreen.searchKey), "fresas");
  expect(await screen.findByText("Fresitas")).toBeTruthy();
  expect(searchPage).toHaveBeenCalledTimes(1);
  expect(searchPage).toHaveBeenCalledWith({ text: "fresas", filter: NO_FILTER, limit: 10, offset: 0 });
  fireEvent.press(screen.getByTestId("projectCard.a"));
  expect(mockNavigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "a" });
});

test("filtrar sin texto busca con los filtros; el botón cuenta los filtros puestos", async () => {
  const searchPage = jest.fn(async () => page(["Pasarela"]));
  setup({ searchPage });
  fireEvent.press(screen.getByTestId(FilterButton.key));
  fireEvent.press(await screen.findByTestId(`${FilterSheet.careerKey}.gastronomia`));
  fireEvent.press(screen.getByTestId(`${FilterSheet.careerKey}.biologia`));
  // Los filtros puestos se ven dentro de la hoja.
  const sheet = within(screen.UNSAFE_getByType(Modal));
  expect(await sheet.findByText("2 filtros activos")).toBeTruthy();
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  expect(await screen.findByText("Pasarela")).toBeTruthy();
  expect(searchPage).toHaveBeenLastCalledWith({
    text: "",
    filter: { careers: ["gastronomia", "biologia"], skills: [], onlyOpen: false },
    limit: 10,
    offset: 0,
  });
  expect(screen.getByLabelText("Filtros (2)")).toBeTruthy();
});

test("la hoja cuenta con lo escrito y el texto se combina con los filtros", async () => {
  const searchPage = jest.fn(async ({ text, filter }: { text: string; filter: { onlyOpen: boolean } }) =>
    text === "fresas" && filter.onlyOpen ? page(["Fresitas abierto"]) : page(["Uno", "Dos", "Tres"]),
  );
  setup({ searchPage });
  fireEvent.changeText(screen.getByTestId(ExploreScreen.searchKey), "fresas");
  await screen.findByText("Uno");
  fireEvent.press(screen.getByTestId(FilterButton.key));
  await waitFor(() => expect(screen.getByText("Ver 3 proyectos")).toBeTruthy());
  fireEvent(await screen.findByTestId(FilterSheet.openOnlyKey), "valueChange", true);
  await waitFor(() => expect(screen.getByText("Ver 1 proyecto")).toBeTruthy());
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  expect(await screen.findByText("Fresitas abierto")).toBeTruthy();
});

test("quitar un filtro activo deja los demás", async () => {
  const searchPage = jest.fn(async () => page(["Todos"]));
  setup({ searchPage });
  fireEvent.press(screen.getByTestId(FilterButton.key));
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
    expect(searchPage).toHaveBeenLastCalledWith({ text: "", filter: { careers: ["biologia"], skills: [], onlyOpen: true }, limit: 10, offset: 0 }),
  );
});

test("quitar todos los filtros sin texto vuelve a la abeja", async () => {
  setup({ searchPage: async () => page(["Pasarela"]) });
  fireEvent.press(screen.getByTestId(FilterButton.key));
  fireEvent.press(await screen.findByTestId(`${FilterSheet.careerKey}.gastronomia`));
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  expect(await screen.findByText("Pasarela")).toBeTruthy();
  fireEvent.press(screen.getByTestId(FilterButton.key));
  fireEvent.press(await screen.findByTestId(FilterSheet.clearKey));
  await waitFor(() => expect(screen.getByTestId(FilterSheet.applyKey)).not.toBeDisabled());
  fireEvent.press(screen.getByTestId(FilterSheet.applyKey));
  expect(await screen.findByTestId(ExploreScreen.idleKey)).toBeTruthy();
  expect(screen.queryByText("Pasarela")).toBeNull();
});

test("sin resultados lo dice", async () => {
  setup({ searchPage: async () => ({ projects: [], total: 0 }) });
  fireEvent.changeText(screen.getByTestId(ExploreScreen.searchKey), "xyz");
  expect(await screen.findByText("Ningún proyecto coincide")).toBeTruthy();
});

test("un error ofrece reintentar", async () => {
  const searchPage = jest
    .fn()
    .mockRejectedValueOnce(new Error("Sin conexión"))
    .mockResolvedValue({ projects: [project({ id: "a", title: "Fresitas" })], total: 1 });
  setup({ searchPage });
  fireEvent.changeText(screen.getByTestId(ExploreScreen.searchKey), "fresas");
  fireEvent.press(await screen.findByTestId(ExploreScreen.retryKey));
  expect(await screen.findByText("Fresitas")).toBeTruthy();
  await waitFor(() => expect(searchPage).toHaveBeenCalledTimes(2));
});
