import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { AccountPanel } from "@/src/features/auth/presentation/components/AccountPanel";
import UpgradeAccountScreen from "@/src/features/auth/presentation/screens/UpgradeAccountScreen";
import { renderScreen } from "../../support/renderScreen";

const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
const mockSession = {
  user: { userId: "anon1", name: "Invitado", email: "anon_1@anonymous.invalid", isAnonymous: true },
  isGuest: true,
  hasAccount: false,
  guestName: "Laura" as string | null,
  busy: false,
  error: null as string | null,
  clearError: jest.fn(),
  upgrade: jest.fn(),
  lastFailureCode: jest.fn(() => null as string | null),
  logout: jest.fn(),
};
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  ...jest.requireActual("@/src/features/auth/presentation/context/SessionContext"),
  useSession: () => mockSession,
  useAuthForm: () => mockSession,
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate, dispatch: mockDispatch, addListener: () => () => {}, setOptions: () => {} }),
}));

const K = UpgradeAccountScreen;

function fill() {
  fireEvent.changeText(screen.getByTestId(K.emailKey), "laura@demo.com");
  fireEvent.changeText(screen.getByTestId(K.passwordKey), "123456");
  fireEvent.changeText(screen.getByTestId(K.confirmationKey), "123456");
  fireEvent.press(screen.getByTestId(K.submitKey));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.error = null;
  mockSession.hasAccount = false;
  mockSession.lastFailureCode.mockReturnValue(null);
});

test("parte del nombre que ya usaba y dice que no se pierde nada", () => {
  renderScreen(UpgradeAccountScreen, new Container());
  expect(screen.getByTestId(K.nameKey).props.value).toBe("Laura");
  expect(screen.getByTestId(K.keptKey)).toHaveTextContent(/Conservas tus proyectos guardados/);
});

test("al guardarla pasa al onboarding (los datos del perfil)", async () => {
  mockSession.upgrade.mockResolvedValue(true);
  renderScreen(UpgradeAccountScreen, new Container());
  fill();
  await waitFor(() => expect(mockSession.upgrade).toHaveBeenCalledWith({ name: "Laura", email: "laura@demo.com", password: "123456", confirmation: "123456" }));
  await waitFor(() => expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "REPLACE", payload: expect.objectContaining({ name: "Onboarding" }) })));
});

test("si el correo ya tiene cuenta lo explica y ofrece entrar", async () => {
  mockSession.upgrade.mockResolvedValue(false);
  mockSession.lastFailureCode.mockReturnValue("ANON_UPGRADE_EMAIL_TAKEN");
  renderScreen(UpgradeAccountScreen, new Container());
  fill();
  expect(await screen.findByText("Ese correo ya tiene cuenta")).toBeTruthy();
  fireEvent.press(screen.getByText("Entrar con esa cuenta"));
  expect(mockNavigate).toHaveBeenCalledWith("Login");
  expect(mockDispatch).not.toHaveBeenCalled();
});

test("otro error se muestra junto al formulario", async () => {
  mockSession.upgrade.mockResolvedValue(false);
  mockSession.error = "Las contraseñas no coinciden.";
  renderScreen(UpgradeAccountScreen, new Container());
  expect(screen.getByTestId(K.errorKey)).toHaveTextContent("Las contraseñas no coinciden.");
});

test("con la cuenta ya guardada no muestra el formulario", () => {
  mockSession.hasAccount = true;
  renderScreen(UpgradeAccountScreen, new Container());
  expect(screen.getByTestId(K.doneKey)).toBeTruthy();
  expect(screen.queryByTestId(K.submitKey)).toBeNull();
});

test("el panel del invitado abre la pantalla de guardar cuenta", () => {
  renderScreen(AccountPanel, new Container());
  fireEvent.press(screen.getByTestId(AccountPanel.saveAccountKey));
  expect(mockNavigate).toHaveBeenCalledWith("UpgradeAccount");
});
