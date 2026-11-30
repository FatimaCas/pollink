import {
  RobleApiAuthException,
  RobleApiException,
  RobleApiHttpException,
  RobleApiNetworkException,
  RobleApiTimeoutException,
} from "roble-client";

// De dónde viene un fallo, para quien quiera reaccionar distinto (reintentar si
// fue la red, pedir que entre otra vez si fue la sesión).
export type RobleErrorKind =
  | "NETWORK" // sin conexión con el servidor
  | "TIMEOUT" // el servidor no contestó a tiempo
  | "SERVER" // el servidor falló (5xx)
  | "SESSION" // la sesión ya no vale
  | "NOT_FOUND" // el 404 que el repositorio pidió explicar (`notFound`)
  | "FORBIDDEN"
  | "CLIENT" // el servidor rechazó la petición con un mensaje (4xx)
  | "OTHER";

// El mensaje que sí se le puede enseñar a una persona. Los textos de la
// librería («Network request failed», «HTTP 502…») no lo son.
const NETWORK_MESSAGE = "No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.";
const TIMEOUT_MESSAGE = "El servidor tardó demasiado en responder. Intenta de nuevo.";
const SERVER_MESSAGE = "El servidor tuvo un problema. Intenta de nuevo en un momento.";
const SESSION_MESSAGE = "Tu sesión ya no es válida. Vuelve a entrar.";
const OTHER_MESSAGE = "No se pudo completar la acción. Intenta de nuevo.";

// En React Native `fetch` falla con un `TypeError` de texto fijo cuando no hay red.
const FETCH_FAILED = /network request failed|failed to fetch|network error|load failed/i;

// Qué fue y qué decir, o `null` si no es un fallo de red ni de Roble (un bug de
// la app, que no se debe disfrazar).
export function describeRobleError(e: unknown): { kind: RobleErrorKind; message: string } | null {
  if (e instanceof RobleApiNetworkException) return { kind: "NETWORK", message: NETWORK_MESSAGE };
  if (e instanceof RobleApiTimeoutException) return { kind: "TIMEOUT", message: TIMEOUT_MESSAGE };
  if (e instanceof TypeError && FETCH_FAILED.test(e.message)) return { kind: "NETWORK", message: NETWORK_MESSAGE };
  if (e instanceof RobleApiAuthException) return { kind: "SESSION", message: SESSION_MESSAGE };
  if (e instanceof RobleApiHttpException) {
    if (e.statusCode >= 500) return { kind: "SERVER", message: SERVER_MESSAGE };
    if (e.statusCode === 401) return { kind: "SESSION", message: SESSION_MESSAGE };
    if (e.statusCode === 403) return { kind: "FORBIDDEN", message: "Tu cuenta no puede hacer esto." };
    // Un 4xx trae el motivo del servidor (p. ej. un dato inválido): se conserva.
    return { kind: "CLIENT", message: e.message || OTHER_MESSAGE };
  }
  if (e instanceof RobleApiException) return { kind: "OTHER", message: OTHER_MESSAGE };
  return null;
}

// Aquí mueren las excepciones del paquete: cada repositorio las traduce al
// `Failure` de su feature, para que la pantalla no vea nunca un código HTTP ni
// un texto técnico. `toFailure` recibe además el `kind`, por si el `Failure` de
// la feature tiene un código para él.
//
// Un 404 con propiedad por fila significa «no existe **o** no es tuya»: el
// servidor contesta igual a propósito. `notFound` deja decirlo bien.
export async function guardRoble<T>(
  action: () => Promise<T>,
  toFailure: (message: string, kind?: RobleErrorKind) => Error,
  options: { notFound?: string } = {},
): Promise<T> {
  try {
    return await action();
  } catch (e) {
    if (e instanceof RobleApiHttpException && e.statusCode === 404 && options.notFound) {
      throw toFailure(options.notFound, "NOT_FOUND");
    }
    const described = describeRobleError(e);
    if (described) throw toFailure(described.message, described.kind);
    throw e;
  }
}

// Fechas: Roble devuelve ISO; las filas viejas pueden traer nulos.
export function parseDate(value: unknown, fallback = new Date(0)): Date {
  if (value == null || value === "") return fallback;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? fallback : d;
}

export function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

// Una columna nueva llega nula en las filas de antes, y vacía no es lo mismo que
// puesta: las dos significan «sin valor».
export function textOrNull(value: unknown): string | null {
  const text = value == null ? "" : String(value).trim();
  return text ? text : null;
}

export type Row = Record<string, any>;

// `jobs` y `skills` son jsonb: llegan como lista, o como texto JSON si se
// escribieron con `JSON.stringify` (Roble rechaza la lista nativa).
export function toStringList(value: unknown): string[] {
  let list: unknown = value;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      return list ? [String(list)] : [];
    }
  }
  return Array.isArray(list) ? list.map((x) => String(x).trim()).filter(Boolean) : [];
}
