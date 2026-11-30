import { act, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { PaperProvider } from "react-native-paper";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { SnackbarProvider } from "@/src/core/feedback/SnackbarProvider";
import { AuthRepository } from "@/src/features/auth/domain/repositories/AuthRepository";
import { SessionProvider, useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { fake } from "../../support/fake";

const user = { userId: "u1", name: "Ana", email: "ana@demo.com", isAnonymous: false };

function setup() {
  let expire: () => void = () => {};
  const auth = fake<AuthRepository>({
    restoreSession: async () => user,
    onSessionExpired: (listener) => {
      expire = listener;
      return () => {};
    },
  });
  const container = new Container();
  container.register(TOKENS.AuthRepo, auth);
  const nav = { goToLogin: jest.fn(), resetToLogin: jest.fn() };
  let session!: ReturnType<typeof useSession>;
  const Probe = () => {
    session = useSession();
    return null;
  };
  render(
    <DIProvider container={container}>
      <PaperProvider>
        <SnackbarProvider>
          <SessionProvider navigation={nav}>
            <Probe />
          </SessionProvider>
        </SnackbarProvider>
      </PaperProvider>
    </DIProvider>,
  );
  return { nav, expire: () => expire(), session: () => session };
}

describe("SessionProvider y la navegación", () => {
  test("al caducar la sesión deja Inicio y Login (no apila Login sobre lo privado)", async () => {
    const { nav, expire, session } = setup();
    await waitFor(() => expect(session().user?.userId).toBe("u1"));
    act(() => expire());
    expect(nav.resetToLogin).toHaveBeenCalledTimes(1);
    expect(nav.goToLogin).not.toHaveBeenCalled();
    expect(session().user).toBeNull();
  });

  test("si no había sesión, caducar no navega", async () => {
    const { nav, expire, session } = setup();
    await waitFor(() => expect(session().user?.userId).toBe("u1"));
    act(() => expire());
    act(() => expire());
    expect(nav.resetToLogin).toHaveBeenCalledTimes(1);
  });

  test("ensureLoggedIn sin cuenta abre Login encima y responde false", async () => {
    const { nav, expire, session } = setup();
    await waitFor(() => expect(session().user?.userId).toBe("u1"));
    act(() => expire());
    let allowed = true;
    act(() => {
      allowed = session().ensureLoggedIn();
    });
    expect(allowed).toBe(false);
    expect(nav.goToLogin).toHaveBeenCalledTimes(1);
  });
});
