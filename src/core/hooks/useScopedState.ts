import { useCallback, useState } from "react";

// Estado que pertenece a un «dueño» (la persona de la sesión, un proyecto…).
// Cuando el dueño cambia, el estado vuelve a `initial` en ese mismo render: no
// hay un instante en que la pantalla muestre lo de la cuenta anterior ni un
// «No pudimos cargar» porque `loading` quedó en falso de antes.
//
// Reiniciar «al comparar con el render anterior» es el patrón que React
// recomienda en vez de un `useEffect` que llama a `setState`.
export function useScopedState<T>(scope: string | null, initial: T): [T, (update: T | ((current: T) => T)) => void] {
  const [state, setState] = useState<{ scope: string | null; value: T }>({ scope, value: initial });
  if (state.scope !== scope) setState({ scope, value: initial });

  const set = useCallback(
    (update: T | ((current: T) => T)) =>
      setState((current) => ({
        scope: current.scope,
        value: typeof update === "function" ? (update as (c: T) => T)(current.value) : update,
      })),
    [],
  );
  return [state.scope === scope ? state.value : initial, set];
}
