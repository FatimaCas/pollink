// Lo que la feature necesita que alguien sepa hacer con el bucket. No decide:
// valida y traduce errores el repositorio.
export interface FileDataSource {
  // Sube lo que hay en `uri` y devuelve el `fileId`.
  upload(params: { uri: string; fileName: string; mimeType: string; folder?: string }): Promise<string>;
  downloadUrl(fileId: string): Promise<string>;
  remove(fileId: string): Promise<void>;
}
