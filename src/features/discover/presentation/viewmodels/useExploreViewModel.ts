import { useCallback, useEffect, useRef, useState } from "react";

import { useInject } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { messageOf } from "@/src/core/utils/formatters";
import { DiscoverProject } from "../../domain/entities/DiscoverProject";
import { activeCount, NO_FILTER, ProjectFilter } from "../../domain/entities/ProjectFilter";
import { DiscoverRepository } from "../../domain/repositories/DiscoverRepository";
import { FEED_PAGE_SIZE } from "./useDiscoverViewModel";
import { useSavedToggle } from "./useSavedToggle";

// Espera tras la última tecla antes de buscar.
export const SEARCH_DEBOUNCE_MS = 300;

// Estado de Explorar: el texto, los filtros de la hoja y los resultados
// paginados. Sin texto y sin filtros no se busca nada: la pantalla muestra la abeja.
export function useExploreViewModel() {
  const repo = useInject<DiscoverRepository>(TOKENS.DiscoverRepo);
  const snackbar = useSnackbar();
  const { savedIds, toggleSaved } = useSavedToggle();

  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProjectFilter>(NO_FILTER);
  const [loaded, setLoaded] = useState<DiscoverProject[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cada búsqueda lleva un número: si llega una vieja después de una nueva, se ignora.
  const ticket = useRef(0);
  const loadedCount = useRef(0);
  useEffect(() => {
    loadedCount.current = loaded.length;
  }, [loaded]);

  const idle = query.trim() === "" && activeCount(filter) === 0;

  // El texto se busca cuando se deja de escribir.
  useEffect(() => {
    const id = setTimeout(() => setQuery(text), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text]);

  // La búsqueda que toca (`null` en reposo) y la última que respondió: mientras
  // no coinciden, se está cargando.
  const searchKey = idle ? null : `${filter.careers.join(",")}|${filter.skills.join(",")}|${filter.onlyOpen}|${query}`;
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);
  const loading = searchKey !== null && resolvedKey !== searchKey;

  const search = useCallback(
    async (q: string, f: ProjectFilter, key: string) => {
      const mine = ++ticket.current;
      try {
        const page = await repo.searchPage({ text: q, filter: f, limit: FEED_PAGE_SIZE, offset: 0 });
        if (mine !== ticket.current) return;
        setLoaded(page.projects);
        setTotal(page.total);
        setError(null);
      } catch (e) {
        if (mine !== ticket.current) return;
        setLoaded([]);
        setTotal(0);
        setError(messageOf(e));
      }
      setResolvedKey(key);
    },
    [repo],
  );

  useEffect(() => {
    // En reposo no se busca, y una búsqueda en vuelo queda descartada. Lo que
    // quedó cargado no se ve (`projects` sale vacío) y la próxima búsqueda lo
    // reemplaza.
    if (searchKey === null) {
      ticket.current++;
      return;
    }
    (async () => {
      await search(query, filter, searchKey);
    })();
  }, [searchKey, query, filter, search]);

  const retry = useCallback(() => {
    if (searchKey === null) return;
    setResolvedKey(null);
    return search(query, filter, searchKey);
  }, [search, query, filter, searchKey]);

  const loadMore = useCallback(async () => {
    if (idle || loading || loadingMore || loadedCount.current >= total) return;
    const mine = ticket.current;
    setLoadingMore(true);
    try {
      const page = await repo.searchPage({ text: query, filter, limit: FEED_PAGE_SIZE, offset: loadedCount.current });
      if (mine !== ticket.current) return;
      setLoaded((current) => {
        const seen = new Set(current.map((p) => p.id));
        return [...current, ...page.projects.filter((p) => !seen.has(p.id))];
      });
      setTotal(page.total);
    } catch (e) {
      if (mine === ticket.current) snackbar(messageOf(e), { error: true });
    } finally {
      setLoadingMore(false);
    }
  }, [repo, idle, query, filter, loading, loadingMore, total, snackbar]);

  const projects = idle ? [] : loaded;

  return {
    text,
    setText,
    filter,
    setFilter,
    idle,
    projects,
    total,
    loading,
    loadingMore,
    error,
    retry,
    loadMore,
    savedIds,
    toggleSaved,
  };
}
