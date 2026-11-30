import { act, renderHook } from "@testing-library/react-native";

import { useScopedState } from "@/src/core/hooks/useScopedState";

describe("useScopedState", () => {
  test("guarda y actualiza dentro del mismo dueño", () => {
    const { result } = renderHook(({ scope }: { scope: string | null }) => useScopedState(scope, { n: 0 }), { initialProps: { scope: "a" as string | null } });
    act(() => result.current[1]((s) => ({ n: s.n + 1 })));
    act(() => result.current[1]({ n: 5 }));
    expect(result.current[0]).toEqual({ n: 5 });
  });

  test("al cambiar de dueño vuelve a lo inicial en el mismo render, sin pasar por lo viejo", () => {
    const seen: number[] = [];
    const { result, rerender } = renderHook(
      ({ scope }: { scope: string | null }) => {
        const out = useScopedState(scope, { n: 0 });
        seen.push(out[0].n);
        return out;
      },
      { initialProps: { scope: "a" as string | null } },
    );
    act(() => result.current[1]({ n: 9 }));
    seen.length = 0;
    rerender({ scope: "b" });
    expect(result.current[0]).toEqual({ n: 0 });
    expect(seen).not.toContain(9); // ni un render con el valor de la cuenta anterior
  });

  test("volver al dueño anterior no recupera lo viejo", () => {
    const { result, rerender } = renderHook(({ scope }: { scope: string | null }) => useScopedState(scope, { n: 0 }), { initialProps: { scope: "a" as string | null } });
    act(() => result.current[1]({ n: 9 }));
    rerender({ scope: null });
    rerender({ scope: "a" });
    expect(result.current[0]).toEqual({ n: 0 });
  });

  test("una escritura tardía del dueño anterior no entra en el estado del nuevo", () => {
    const { result, rerender } = renderHook(({ scope }: { scope: string | null }) => useScopedState(scope, { n: 0 }), { initialProps: { scope: "a" as string | null } });
    const setOfA = result.current[1];
    rerender({ scope: "b" });
    act(() => setOfA({ n: 9 })); // la lectura de «a» llega después del cambio
    expect(result.current[0]).toEqual({ n: 0 });
    act(() => result.current[1]({ n: 3 }));
    expect(result.current[0]).toEqual({ n: 3 });
  });
});
