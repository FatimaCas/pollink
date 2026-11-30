import { act, renderHook } from "@testing-library/react-native";

import { useReloadable } from "@/src/core/hooks/useReloadable";

describe("useReloadable", () => {
  test("empieza sin refrescar y con versión 0", () => {
    const { result } = renderHook(() => useReloadable());
    expect(result.current).toMatchObject({ version: 0, refreshing: false });
  });

  test("reload sube la versión y enciende refreshing hasta que el efecto avisa con settled", () => {
    const { result } = renderHook(() => useReloadable());
    act(() => result.current.reload());
    expect(result.current).toMatchObject({ version: 1, refreshing: true });
    act(() => result.current.settled());
    expect(result.current.refreshing).toBe(false);
    expect(result.current.version).toBe(1);
  });

  test("reload y settled son estables (sirven como dependencias de un efecto)", () => {
    const { result, rerender } = renderHook(() => useReloadable());
    const { reload, settled } = result.current;
    rerender({});
    act(() => result.current.reload());
    expect(result.current.reload).toBe(reload);
    expect(result.current.settled).toBe(settled);
  });
});
