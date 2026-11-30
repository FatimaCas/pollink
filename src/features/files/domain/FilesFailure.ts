// Lo que el repositorio de archivos lanza cuando una operación no se puede
// hacer: por una regla del dominio (tipo o tamaño) o porque el servidor la rechazó.
export type FilesFailureCode =
  // El archivo ya no está (404): al borrar es lo que se quería.
  "MISSING";

export class FilesFailure extends Error {
  constructor(
    message: string,
    readonly code: FilesFailureCode | null = null,
  ) {
    super(message);
    this.name = "FilesFailure";
  }
}
