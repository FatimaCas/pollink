import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { FollowRepository } from "@/src/features/follows/domain/repositories/FollowRepository";
import { useFollowToggle } from "@/src/features/follows/presentation/hooks/useFollowToggle";
import { fake } from "../../support/fake";

const me = { userId: "u_me", name: "Yo", email: "y@x.co", isAnonymous: false };
jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession({ currentUser: () => me }),
}));

const wrap = (repo: Partial<FollowRepository>) => {
  const c = new Container().register(TOKENS.FollowRepo, fake<FollowRepository>({ followingIds: async () => [], ...repo }, "FollowRepo"));
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <DIProvider container={c}>{children}</DIProvider>;
  };
};

describe("useFollowToggle", () => {
  test("dos toques rápidos sobre la misma persona escriben una sola vez", async () => {
    let finish!: () => void;
    const follow = jest.fn(() => new Promise<void>((r) => (finish = r)));
    const unfollow = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useFollowToggle(["u_x"]), { wrapper: wrap({ follow, unfollow }) });
    await act(async () => {
      const first = result.current.toggle("u_x");
      await result.current.toggle("u_x"); // antes de que el servidor conteste
      finish();
      await first;
    });
    expect(follow).toHaveBeenCalledTimes(1);
    expect(unfollow).not.toHaveBeenCalled();
    expect(result.current.isFollowing("u_x")).toBe(true);
  });

  test("si el servidor rechaza, vuelve a «Seguir» y avisa", async () => {
    const follow = jest.fn().mockRejectedValue(new Error("sin red"));
    const { result } = renderHook(() => useFollowToggle(["u_x"]), { wrapper: wrap({ follow }) });
    await act(async () => {
      await result.current.toggle("u_x");
    });
    expect(result.current.isFollowing("u_x")).toBe(false);
    expect(result.current.error).toBe("sin red");
  });

  test("tras terminar, un nuevo toque sí vale (deja de seguir)", async () => {
    const follow = jest.fn().mockResolvedValue(undefined);
    const unfollow = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useFollowToggle(["u_x"]), { wrapper: wrap({ follow, unfollow }) });
    await act(async () => {
      await result.current.toggle("u_x");
    });
    await waitFor(() => expect(result.current.isFollowing("u_x")).toBe(true));
    await act(async () => {
      await result.current.toggle("u_x");
    });
    expect(unfollow).toHaveBeenCalledTimes(1);
    expect(result.current.isFollowing("u_x")).toBe(false);
  });

  test("cambiar la lista de personas no vuelve a leer a quién sigo", async () => {
    const followingIds = jest.fn().mockResolvedValue([]);
    const { rerender } = renderHook(({ ids }: { ids: string[] }) => useFollowToggle(ids), { wrapper: wrap({ followingIds }), initialProps: { ids: ["a"] } });
    await waitFor(() => expect(followingIds).toHaveBeenCalledTimes(1));
    rerender({ ids: ["a", "b"] });
    expect(followingIds).toHaveBeenCalledTimes(1);
  });
});
