import { act, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { PaperProvider } from "react-native-paper";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { SnackbarProvider } from "@/src/core/feedback/SnackbarProvider";
import { AuthFailure } from "@/src/features/auth/domain/AuthFailure";
import { AuthRepository } from "@/src/features/auth/domain/repositories/AuthRepository";
import { SessionProvider, useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { fake } from "../../support/fake";

const user = { userId: "u1", name: "Ana", email: "ana@demo.com", isAnonymous: false };

function setup(logout: () => Promise<void>) {
  const container = new Container();
  container.register(TOKENS.AuthRepo, fake<AuthRepository>({ restoreSession: async () => user, onSessionExpired: () => () => {}, logout }));
  let session!: ReturnType<typeof useSession>;
  const Probe = () => {
    session = useSession();
    return null;
  };
  const view = render(
    <DIProvider container={container}>
      <PaperProvider>
        <SnackbarProvider>
          <SessionProvider>
            <Probe />
          </SessionProvider>
        </SnackbarProvider>
      </PaperProvider>
    </DIProvider>,
  );
  return { session: () => session, view };
}

describe("logout", () => {
  test("si falla, la sesión sigue, responde false y avisa", async () => {
    const { session, view } = setup(async () => Promise.reject(new AuthFailure("No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.")));
    await waitFor(() => expect(session().user?.userId).toBe("u1"));
    let ok = true;
    await act(async () => {
      ok = await session().logout();
    });
    expect(ok).toBe(false);
    expect(session().user?.userId).toBe("u1");
    expect(await view.findByText(/No hay conexión/)).toBeTruthy();
  });

  test("si sale bien, limpia la sesión y responde true", async () => {
    const { session } = setup(async () => {});
    await waitFor(() => expect(session().user?.userId).toBe("u1"));
    let ok = false;
    await act(async () => {
      ok = await session().logout();
    });
    expect(ok).toBe(true);
    expect(session().user).toBeNull();
  });
});
