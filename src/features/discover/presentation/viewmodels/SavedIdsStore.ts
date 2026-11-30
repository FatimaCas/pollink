import { DiscoverRepository } from "../../domain/repositories/DiscoverRepository";

const NONE: ReadonlySet<string> = new Set();

// Qué proyectos guardó la persona de la sesión, **uno solo para toda la app**.
// Antes cada pantalla (Descubrir, Explorar, Guardados) guardaba su copia: guardar
// en una no se veía en las otras hasta remontarlas, y al cerrar sesión las que
// seguían montadas conservaban los guardados de la cuenta anterior.
//
// - Los ids se piden una vez por persona, aunque varias pantallas lo pidan.
// - `idsFor(userId)` responde vacío mientras no se hayan leído los de esa
//   persona: nunca se enseñan los de otra.
// - Un toque durante la lectura inicial se conserva (no lo pisa la respuesta).
// - Una lectura de la persona anterior que llega tarde se descarta.
// - Si la lectura falló (p. ej. sin red al abrir), el siguiente `bind` de la
//   misma persona (otra pantalla que se monta, un toque en el marcador) la
//   reintenta: un fallo pasajero no deja los marcadores vacíos toda la sesión.
export class SavedIdsStore {
  private ids: ReadonlySet<string> = NONE;
  private owner: string | null = null;
  private epoch = 0;
  private touched = new Map<string, boolean>();
  // La última lectura de `owner` falló y se puede reintentar.
  private failed = false;
  private listeners = new Set<() => void>();

  constructor(private readonly repo: DiscoverRepository) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  // Los ids de `userId`, o ninguno si lo guardado es de otra persona. Estable
  // entre cambios: lo pide `useSyncExternalStore`.
  idsFor(userId: string | null): ReadonlySet<string> {
    return userId !== null && userId === this.owner ? this.ids : NONE;
  }

  // Liga el almacén a la persona de la sesión. Si es otra, olvida y lee.
  bind(userId: string | null): void {
    if (userId === this.owner) {
      if (this.failed) this.load();
      return;
    }
    this.epoch += 1;
    this.owner = userId;
    this.ids = NONE;
    this.touched = new Map();
    this.failed = false;
    this.notify();
    this.load();
  }

  // Lee los guardados de `owner`. Los toques hechos mientras tanto (o desde una
  // lectura fallida) se aplican encima de la respuesta.
  private load(): void {
    const userId = this.owner;
    if (userId === null) return;
    this.failed = false;
    this.epoch += 1;
    const epoch = this.epoch;
    // `Promise.resolve().then` para que un fallo síncrono del repositorio
    // también cuente como «sin red» y no rompa el efecto que liga el almacén.
    Promise.resolve()
      .then(() => this.repo.savedIds(userId))
      .then((loaded) => {
        if (epoch !== this.epoch) return;
        const next = new Set(loaded);
        for (const [id, on] of this.touched) {
          if (on) next.add(id);
          else next.delete(id);
        }
        this.ids = next;
        this.touched = new Map();
        this.notify();
      })
      .catch(() => {
        // Sin red: quedan los toques de ahora y se puede reintentar al volver.
        if (epoch !== this.epoch) return;
        this.failed = true;
        this.ids = new Set([...this.touched].filter(([, on]) => on).map(([id]) => id));
        this.notify();
      });
  }

  // El cambio optimista (y su deshacer) de un proyecto de la persona ligada.
  set(projectId: string, saved: boolean): void {
    if (this.owner === null) return;
    this.touched.set(projectId, saved);
    const next = new Set(this.ids);
    if (saved) next.add(projectId);
    else next.delete(projectId);
    this.ids = next;
    this.notify();
  }

  private notify() {
    for (const listener of [...this.listeners]) listener();
  }
}
