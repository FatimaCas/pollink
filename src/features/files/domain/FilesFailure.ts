// Lo que el repositorio de archivos lanza cuando una operación no se puede
// hacer: por una regla del dominio (tipo o tamaño) o porque el servidor la rechazó.
export class FilesFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FilesFailure";
  }
}
