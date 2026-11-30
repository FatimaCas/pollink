import { useEffect, useReducer } from "react";

import { usePeopleDirectory } from "@/src/features/profile/presentation/hooks/usePeopleDirectory";

// Nombre y foto de una lista de personas, del directorio de B. Precarga todos
// de una vez y vuelve a pintar cuando llegan; mientras tanto dan `null`.
// Para un solo nombre basta `usePersonName`.
export function usePeople(userIds: readonly string[]) {
  const directory = usePeopleDirectory();
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => directory.subscribe(rerender), [directory]);

  const key = [...new Set(userIds)].sort().join(",");
  useEffect(() => {
    if (key) void directory.preload(key.split(","));
  }, [directory, key]);

  return {
    nameOf: (userId: string) => directory.nameOf(userId),
    photoOf: (userId: string) => directory.photoOf(userId),
  };
}

// Solo los nombres.
export function usePeopleNames(userIds: readonly string[]): (userId: string) => string | null {
  return usePeople(userIds).nameOf;
}
