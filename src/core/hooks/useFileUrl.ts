import { useCallback, useEffect, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { cleanRef, isDirectUrl } from "@/src/core/utils/fileRef";

// Lo único que `core` necesita de los archivos: pedir el enlace de descarga.
// `FileRepository` (feature `files`) lo cumple, y `TOKENS.FileRepo` lo entrega.
export interface FileUrlSource {
  getDownloadUrl(ref: string): Promise<string>;
}

// Los enlaces de Roble duran «unos minutos»: se reusan mientras es seguro y se
// piden de nuevo antes. Así una lista de tarjetas no pide un enlace por cada
// pintada.
export const URL_TTL_MS = 3 * 60 * 1000;

interface Entry {
  url?: string;
  expires: number;
  pending?: Promise<string>;
}

// Un caché por repositorio: la prueba y la app no se pisan.
const caches = new WeakMap<FileUrlSource, Map<string, Entry>>();

function cacheOf(repo: FileUrlSource) {
  let cache = caches.get(repo);
  if (!cache) caches.set(repo, (cache = new Map()));
  return cache;
}

// El enlace de descarga de `ref` (un `fileId`), pedido una sola vez aunque lo
// pidan varios a la vez. `force` ignora el caché (el enlace venció).
export function resolveFileUrl(repo: FileUrlSource, ref: string, now: () => number = Date.now, force = false): Promise<string> {
  if (isDirectUrl(ref)) return Promise.resolve(ref);
  const cache = cacheOf(repo);
  const hit = cache.get(ref);
  if (!force && hit) {
    if (hit.pending) return hit.pending;
    if (hit.url && hit.expires > now()) return Promise.resolve(hit.url);
  }
  const pending = repo.getDownloadUrl(ref).then(
    (url) => {
      cache.set(ref, { url, expires: now() + URL_TTL_MS });
      return url;
    },
    (e) => {
      cache.delete(ref);
      throw e;
    },
  );
  cache.set(ref, { expires: 0, pending });
  return pending;
}

// El enlace para mostrar el archivo guardado en `ref` (la columna `imageUrl`,
// por ejemplo). `null` mientras carga, si no hay archivo o si no se pudo pedir.
// `refresh` pide uno nuevo: llamarlo cuando la imagen no carga por vencida.
export function useFileUrl(ref: string | null | undefined): {
  url: string | null;
  loading: boolean;
  failed: boolean;
  refresh: () => void;
} {
  const repo = useInject<FileUrlSource>(TOKENS.FileRepo);
  const clean = cleanRef(ref);
  const [state, setState] = useState<{ ref: string | null; url: string | null; failed: boolean }>({
    ref: null,
    url: null,
    failed: false,
  });
  // Los refrescos piden enlace nuevo solo para el `ref` al que se pidieron.
  const [refreshed, setRefreshed] = useState<{ ref: string | null; n: number }>({ ref: null, n: 0 });
  const forced = refreshed.ref === clean;

  useEffect(() => {
    if (!clean) return;
    let cancelled = false;
    resolveFileUrl(repo, clean, Date.now, forced)
      .then((url) => !cancelled && setState({ ref: clean, url, failed: false }))
      .catch(() => !cancelled && setState({ ref: clean, url: null, failed: true }));
    return () => {
      cancelled = true;
    };
  }, [repo, clean, forced, refreshed.n]);

  const refresh = useCallback(() => setRefreshed((r) => ({ ref: clean, n: r.n + 1 })), [clean]);

  // Un enlace de otro archivo no se muestra mientras llega el nuevo.
  const current = clean !== null && state.ref === clean;
  return {
    url: current ? state.url : null,
    loading: clean !== null && !current,
    failed: current && state.failed,
    refresh,
  };
}
