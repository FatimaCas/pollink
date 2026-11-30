import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import SettingsScreen from "@/src/features/profile/presentation/screens/SettingsScreen";
import { renderScreen } from "../../support/renderScreen";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockLogout = jest.fn(async () => true);
let mockSessionOver: Record<string, unknown> = {};
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession({ logout: mockLogout, ...mockSessionOver }),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate, addListener: () => () => {}, setOptions: () => {} }),
}));

const K = SettingsScreen;

beforeEach(() => {
  jest.clearAllMocks();
  mockSessionOver = {};
});

describe("SettingsScreen", () => {
  it("muestra el correo y lleva a Editar perfil", () => {
    renderScreen(SettingsScreen, new Container());
    expect(screen.getByText("l@x.co")).toBeTruthy();
    fireEvent.press(screen.getByTestId(K.editKey));
    expect(mockNavigate).toHaveBeenCalledWith("EditProfile");
  });

  it("cierra sesión al confirmar y vuelve", async () => {
    renderScreen(SettingsScreen, new Container());
    fireEvent.press(screen.getByTestId(K.logoutKey));
    fireEvent.press(await screen.findByTestId(K.confirmKey));
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("si no se pudo cerrar la sesión, se queda en Ajustes", async () => {
    mockLogout.mockResolvedValueOnce(false);
    renderScreen(SettingsScreen, new Container());
    fireEvent.press(screen.getByTestId(K.logoutKey));
    fireEvent.press(await screen.findByTestId(K.confirmKey));
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it("cancelar no cierra la sesión", async () => {
    renderScreen(SettingsScreen, new Container());
    fireEvent.press(screen.getByTestId(K.logoutKey));
    fireEvent.press(await screen.findByTestId(K.cancelKey));
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it("a un invitado le muestra el panel de cuenta, sin cerrar sesión", () => {
    mockSessionOver = { isGuest: true, hasAccount: false };
    renderScreen(SettingsScreen, new Container());
    expect(screen.queryByTestId(K.logoutKey)).toBeNull();
    expect(screen.getByText("Guarda tu cuenta")).toBeTruthy();
  });
});
