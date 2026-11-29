// Una imagen elegida en el dispositivo, antes de subirla.
export interface ImageToUpload {
  // Dónde está: la `uri` que devuelve el selector (en la web es `blob:` o `data:`).
  uri: string;
  fileName: string;
  mimeType: string;
  // Lo que pesa, si el selector lo informa. Si no, no se puede validar aquí y
  // lo limita el bucket.
  sizeBytes?: number | null;
  // Carpeta lógica dentro del bucket: `projects`, `avatars`…
  folder?: string;
}

// Límites de las imágenes. Mismos que conviene poner en el bucket.
export const IMAGE_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  mimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

// El contrato de archivos (bucket de Roble). Los errores llegan como `FilesFailure`.
//
// Quién puede qué lo decide Roble: sube cualquier cuenta con sesión (no los
// invitados) y borra solo quien subió.
export interface FileRepository {
  // Sube una imagen y devuelve su `fileId`, que es lo que se guarda en la fila.
  // Rechaza lo que no sea jpeg, png o webp, y lo que pase de `IMAGE_LIMITS.maxBytes`.
  uploadImage(image: ImageToUpload): Promise<string>;

  // Enlace de descarga firmado de `fileId`. Vence a los pocos minutos: no se guarda.
  getDownloadUrl(fileId: string): Promise<string>;

  // Borra el archivo. Solo puede quien lo subió; borrar uno que ya no existe no falla.
  remove(fileId: string): Promise<void>;
}
