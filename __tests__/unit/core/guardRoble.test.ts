import {
  RobleApiAuthException,
  RobleApiForbiddenException,
  RobleApiHttpException,
  RobleApiNetworkException,
  RobleApiNotFoundException,
  RobleApiTimeoutException,
} from "roble-client";

import { describeRobleError, guardRoble } from "@/src/core/roble/guard";

class Boom extends Error {
  constructor(
    message: string,
    readonly kind?: string,
  ) {
    super(message);
  }
}
const run = (e: unknown, options?: { notFound?: string }) =>
  guardRoble(
    async () => {
      throw e;
    },
    (message, kind) => new Boom(message, kind),
    options,
  );

describe("guardRoble: lo que ve la persona nunca es el texto de la librería", () => {
  test.each([
    ["sin red", new RobleApiNetworkException("Network request failed"), "NETWORK", /conexión/],
    ["fetch de RN sin red", new TypeError("Network request failed"), "NETWORK", /conexión/],
    ["timeout", new RobleApiTimeoutException("timeout of 30000ms"), "TIMEOUT", /tardó/],
    ["5xx", new RobleApiHttpException(502, "HTTP 502 Bad Gateway: <html>"), "SERVER", /servidor tuvo un problema/],
    ["401", new RobleApiHttpException(401, "Unauthorized"), "SESSION", /sesión/],
    ["token vencido", new RobleApiAuthException("refresh failed"), "SESSION", /sesión/],
    ["403", new RobleApiForbiddenException("forbidden by RLS policy xyz"), "FORBIDDEN", /no puede hacer esto/],
  ])("%s", async (_name, error, kind, message) => {
    const failure = (await run(error).catch((e) => e)) as Boom;
    expect(failure).toBeInstanceOf(Boom);
    expect(failure.kind).toBe(kind);
    expect(failure.message).toMatch(message);
    expect(failure.message).not.toMatch(/HTTP 5|Network request|refresh failed|policy|timeout of/);
  });

  test("un 4xx con motivo del servidor lo conserva (p. ej. un dato inválido)", async () => {
    const failure = (await run(new RobleApiHttpException(400, "El título es obligatorio")).catch((e) => e)) as Boom;
    expect(failure.kind).toBe("CLIENT");
    expect(failure.message).toBe("El título es obligatorio");
  });

  test("404 con notFound dice lo que el repositorio pidió", async () => {
    const failure = (await run(new RobleApiNotFoundException("not found"), { notFound: "No existe o no es tuyo." }).catch((e) => e)) as Boom;
    expect(failure.message).toBe("No existe o no es tuyo.");
    expect(failure.kind).toBe("NOT_FOUND");
  });

  test("404 sin notFound sigue siendo un 4xx normal", async () => {
    const failure = (await run(new RobleApiNotFoundException("nada")).catch((e) => e)) as Boom;
    expect(failure.kind).toBe("CLIENT");
  });

  test("un error que no es de Roble ni de red (un bug) no se disfraza", async () => {
    const bug = new RangeError("índice fuera de rango");
    await expect(run(bug)).rejects.toBe(bug);
    expect(describeRobleError(bug)).toBeNull();
  });

  test("lo que sale bien pasa tal cual", async () => {
    await expect(guardRoble(async () => 7, (m) => new Boom(m))).resolves.toBe(7);
  });
});
