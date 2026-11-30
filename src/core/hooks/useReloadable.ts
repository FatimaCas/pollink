import { useCallback, useState } from "react";

// Lo que un view model necesita para «volver a leer»: un contador que el efecto
// de carga usa como dependencia y una bandera `refreshing` para el gesto de
// jalar. `refreshing` se enciende con `reload` y se apaga con `settled()`, que
// el efecto llama cuando termina de leer (llegue bien o mal).
//
// Es distinto de `loading`: `loading` es la primera lectura (spinner de página);
// `refreshing` es una lectura con la lista ya a la vista (círculo del gesto).
export function useReloadable() {
  const [version, setVersion] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const reload = useCallback(() => {
    setRefreshing(true);
    setVersion((v) => v + 1);
  }, []);
  const settled = useCallback(() => setRefreshing(false), []);
  return { version, reload, refreshing, settled };
}
