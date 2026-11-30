import { RobleApiAuthException, RobleApiHttpException, RobleApiNetworkException } from "roble-client";

import { AuthFailure } from "@/src/features/auth/domain/AuthFailure";
import { AuthRepositoryImpl } from "@/src/features/auth/data/repositories/AuthRepositoryImpl";
import { AuthDataSource } from "@/src/features/auth/data/datasources/AuthDataSource";
import { fake } from "../../support/fake";

const repoWith = (source: Partial<AuthDataSource>) => new AuthRepositoryImpl(fake<AuthDataSource>(source));

describe("AuthRepositoryImpl: errores", () => {
  test("cerrar sesión sin red lanza un AuthFailure legible, no el de la librería", async () => {
    const repo = repoWith({ logout: async () => Promise.reject(new RobleApiNetworkException("Network request failed")) });
    const failure = await repo.logout().catch((e) => e);
    expect(failure).toBeInstanceOf(AuthFailure);
    expect(failure.message).toMatch(/conexión/);
  });

  test("cerrar sesión cuando ya no hay token cuenta como cerrada (no deja la sesión atascada)", async () => {
    const repo = repoWith({ logout: async () => Promise.reject(new RobleApiAuthException("No hay token activo para cerrar sesión.")) });
    await expect(repo.logout()).resolves.toBeUndefined();
  });

  test("cerrar sesión con un token que el servidor ya no acepta (401) también cuenta como cerrada", async () => {
    const repo = repoWith({ logout: async () => Promise.reject(new RobleApiHttpException(401, "Unauthorized")) });
    await expect(repo.logout()).resolves.toBeUndefined();
  });

  test("con el servidor caído, cerrar sesión sí falla con un mensaje legible", async () => {
    const repo = repoWith({ logout: async () => Promise.reject(new RobleApiHttpException(503, "HTTP 503")) });
    const failure = await repo.logout().catch((e) => e);
    expect(failure).toBeInstanceOf(AuthFailure);
    expect(failure.message).toMatch(/servidor tuvo un problema/);
  });

  test("entrar sin red dice qué pasó en vez de «entrar sin cuenta no está disponible»", async () => {
    const repo = repoWith({ signInAnonymously: async () => Promise.reject(new RobleApiNetworkException("x")) });
    const failure = await repo.signInAnonymously().catch((e) => e);
    expect(failure.message).toMatch(/conexión/);
    expect(failure.message).not.toMatch(/sin cuenta/);
  });

  test("con el servidor caído, el login muestra un mensaje fijo", async () => {
    const repo = repoWith({ login: async () => Promise.reject(new RobleApiHttpException(503, "HTTP 503")) });
    const failure = await repo.loginWithEmail("a@b.co", "123456").catch((e) => e);
    expect(failure.message).toMatch(/servidor tuvo un problema/);
  });

  test("credenciales malas siguen diciendo lo de siempre", async () => {
    const repo = repoWith({ login: async () => Promise.reject(new RobleApiHttpException(401, "Unauthorized")) });
    const failure = await repo.loginWithEmail("a@b.co", "mala").catch((e) => e);
    expect(failure.message).toBe("Correo o contraseña incorrectos.");
  });
});
