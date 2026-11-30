import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef } from "react";

// Vuelve a leer lo de una pantalla cada vez que recupera el foco (al volver de
// otra pantalla o de otra pestaña), porque lo de allá pudo cambiar lo de aquí.
//
// **No** lo hace la primera vez: el view model ya cargó al montarse, y el
// evento `focus` también salta al montar, así que escuchar `focus` a pelo
// pedía todo dos veces. `reload` debe ser estable (un `useCallback`).
export function useRefreshOnFocus(reload: () => void): void {
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false;
      else reload();
    }, [reload]),
  );
}
