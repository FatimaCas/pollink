// Lo que se guarda en una columna que apunta a un archivo (p. ej. `imageUrl`).
//
// Roble no guarda un enlace permanente: firma uno nuevo cada vez y vence a los
// pocos minutos. Por eso la columna guarda el `fileId` y el enlace se pide al
// mostrar la imagen. Las filas viejas o de prueba pueden traer un enlace
// directo (http, data o blob): se muestra tal cual, sin pedirlo a Roble.
const DIRECT = /^(https?:|data:|blob:|file:|content:)/i;

export const isDirectUrl = (ref: string) => DIRECT.test(ref.trim());

// `null` si la columna está vacía.
export function cleanRef(ref: string | null | undefined): string | null {
  const text = (ref ?? "").trim();
  return text === "" ? null : text;
}
