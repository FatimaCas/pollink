import { act, render, screen, waitFor } from "@testing-library/react-native";
import React, { useEffect } from "react";
import { Text } from "react-native";
import { PaperProvider } from "react-native-paper";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { createLocalContainer } from "@/src/core/di/localContainer";
import { DIProvider } from "@/src/core/di/DIProvider";
import { DummyData } from "@/src/core/data/dummyData";
import { SnackbarProvider } from "@/src/core/feedback/SnackbarProvider";
import { SessionProvider, useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { safeAreaMetrics } from "../../support/renderScreen";

jest.mock("@/src/navigation/navigationRef", () => ({ goToLogin: jest.fn() }));

const probe: { logout?: () => Promise<void> } = {};
function Probe() {
  const s = useSession();
  useEffect(() => {
    probe.logout = s.logout;
  }, [s.logout]);
  return <Text testID="estado">{!s.ready ? "cargando" : s.isGuest ? "invitado" : s.isLoggedIn ? "cuenta" : "sin sesión"}</Text>;
}

function mount(autoGuest: boolean, session?: { userId: string }) {
  const data = new DummyData({ latencyMs: 0 });
  if (session) data.session = { ...session, name: "Ana", email: "ana@demo.com", isAnonymous: false } as never;
  render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <PaperProvider>
        <DIProvider container={createLocalContainer(data)}>
          <SnackbarProvider>
            <SessionProvider autoGuest={autoGuest}>
              <Probe />
            </SessionProvider>
          </SnackbarProvider>
        </DIProvider>
      </PaperProvider>
    </SafeAreaProvider>,
  );
}

describe("SessionProvider autoGuest", () => {
  test("sin sesión guardada entra como invitado (el catálogo exige sesión)", async () => {
    mount(true);
    await waitFor(() => expect(screen.getByTestId("estado")).toHaveTextContent("invitado"));
  });

  test("sin autoGuest se queda sin sesión", async () => {
    mount(false);
    await waitFor(() => expect(screen.getByTestId("estado")).toHaveTextContent("sin sesión"));
  });

  test("con sesión guardada no la reemplaza por una de invitado", async () => {
    mount(true, { userId: "u_ana" });
    await waitFor(() => expect(screen.getByTestId("estado")).toHaveTextContent("cuenta"));
  });

  test("al cerrar sesión vuelve a invitado", async () => {
    mount(true, { userId: "u_ana" });
    await waitFor(() => expect(screen.getByTestId("estado")).toHaveTextContent("cuenta"));
    await act(async () => {
      await probe.logout?.();
    });
    await waitFor(() => expect(screen.getByTestId("estado")).toHaveTextContent("invitado"));
  });
});
