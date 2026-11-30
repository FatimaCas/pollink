import { act, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { PaperProvider } from "react-native-paper";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { SnackbarProvider } from "@/src/core/feedback/SnackbarProvider";
import { AuthFailure } from "@/src/features/auth/domain/AuthFailure";
import { AuthRepository } from "@/src/features/auth/domain/repositories/AuthRepository";
import { SessionProvider, useAuthForm, useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { fake } from "../../support/fake";

// `busy` y `error` cambian en cada intento de login. Quien solo lee quién es el
// usuario (casi todas las pantallas) no debe re-renderizarse por eso.
test("un login que falla no re-renderiza a quien solo lee la sesión", async () => {
  const auth = fake<AuthRepository>({
    restoreSession: async () => null,
    onSessionExpired: () => () => {},
    loginWithEmail: async () => Promise.reject(new AuthFailure("Correo o contraseña incorrectos.")),
  });
  const container = new Container().register(TOKENS.AuthRepo, auth);
  let sessionRenders = 0;
  let formRenders = 0;
  let login!: ReturnType<typeof useSession>["login"];
  let form!: ReturnType<typeof useAuthForm>;
  const Reader = () => {
    const s = useSession();
    login = s.login;
    sessionRenders++;
    return null;
  };
  const FormReader = () => {
    form = useAuthForm();
    formRenders++;
    return null;
  };
  render(
    <DIProvider container={container}>
      <PaperProvider>
        <SnackbarProvider>
          <SessionProvider>
            <Reader />
            <FormReader />
          </SessionProvider>
        </SnackbarProvider>
      </PaperProvider>
    </DIProvider>,
  );
  await waitFor(() => expect(sessionRenders).toBeGreaterThan(0));
  await act(async () => {}); // termina de restaurar la sesión
  const before = { session: sessionRenders, form: formRenders };
  await act(async () => {
    await login("a@x.co", "mala");
  });
  expect(form.error).toBe("Correo o contraseña incorrectos.");
  expect(formRenders).toBeGreaterThan(before.form); // el formulario sí se entera
  expect(sessionRenders).toBe(before.session); // quien lee la sesión, no
});
