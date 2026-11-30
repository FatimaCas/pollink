import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { InvitationRepository } from "@/src/features/invitations/domain/repositories/InvitationRepository";
import { MembersRepository } from "@/src/features/members/domain/repositories/MembersRepository";
import { ProfileRepository } from "@/src/features/profile/domain/repositories/ProfileRepository";
import { ProjectRepository } from "@/src/features/projects/domain/repositories/ProjectRepository";
import { JoinRequestRepository } from "@/src/features/requests/domain/repositories/JoinRequestRepository";
import { NO_TRUST } from "@/src/features/trust/domain/entities/TrustMetrics";
import { TrustRepository } from "@/src/features/trust/domain/repositories/TrustRepository";
import { useApplicantViewModel } from "@/src/features/requests/presentation/viewmodels/useApplicantViewModel";
import { useJoinRequestsViewModel } from "@/src/features/requests/presentation/viewmodels/useJoinRequestsViewModel";
import { fake } from "../../support/fake";
import { profile } from "../../support/profileFixtures";
import { joinRequest } from "../../support/requestFixtures";

jest.mock("@/src/features/auth/presentation/context/SessionContext", () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useSession: () => require("../../support/sessionMock").fakeSession({ currentUser: () => ({ userId: "u_owner", name: "Dueña", email: "o@x.co", isAnonymous: false }) }),
}));

function container(
  requests: Partial<JoinRequestRepository>,
  members: Partial<MembersRepository> = {},
  invitations: Partial<InvitationRepository> = {},
  { profiles = {}, trust = {} }: { profiles?: Partial<ProfileRepository>; trust?: Partial<TrustRepository> } = {},
) {
  return new Container()
    .register(TOKENS.JoinRequestRepo, fake<JoinRequestRepository>(requests, "JoinRequestRepo"))
    .register(TOKENS.MembersRepo, fake<MembersRepository>(members, "MembersRepo"))
    .register(TOKENS.InvitationRepo, fake<InvitationRepository>({ cancelPending: async () => 0, ...invitations }, "InvitationRepo"))
    .register(TOKENS.ProfileRepo, fake<ProfileRepository>({ getProfileOf: async (id) => profile({ userId: id, name: "Ana Ruiz" }), ...profiles }, "ProfileRepo"))
    .register(TOKENS.TrustRepo, fake<TrustRepository>({ getTrustMetricsOf: async () => NO_TRUST, getCommitmentScores: async () => ({}), ...trust }, "TrustRepo"))
    .register(TOKENS.ProjectRepo, fake<ProjectRepository>({ getProject: async () => null }, "ProjectRepo"));
}
function wrap(c: Container) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <DIProvider container={c}>{children}</DIProvider>;
  };
}

describe("useApplicantViewModel", () => {
  test("aceptar le pasa al repositorio quién decide, y si no es el creador no se agrega a nadie", async () => {
    const ensureAcceptable = jest.fn().mockRejectedValue(new Error("Solo el creador del proyecto resuelve las solicitudes."));
    const addMember = jest.fn();
    const c = container({ requestById: async () => joinRequest(), ensureAcceptable }, { addMember });
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    let ok = true;
    await act(async () => { ok = await result.current.decide(true); });
    expect(ok).toBe(false);
    expect(ensureAcceptable).toHaveBeenCalledWith("r1", "u_owner");
    expect(addMember).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/Solo el creador/);
  });

  test("dos toques seguidos en «aceptar» resuelven una sola vez", async () => {
    let release!: () => void;
    const decide = jest.fn(() => new Promise<ReturnType<typeof joinRequest>>((r) => (release = () => r(joinRequest({ state: "accepted" })))));
    const addMember = jest.fn().mockResolvedValue({});
    const c = container(
      { requestById: async () => joinRequest(), ensureAcceptable: async () => joinRequest(), decide, cancelPending: async () => 0 },
      { addMember },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    let first!: Promise<boolean>;
    let second = true;
    await act(async () => {
      first = result.current.decide(true);
      second = await result.current.decide(true);
    });
    expect(second).toBe(false);
    await act(async () => {
      release();
      await first;
    });
    expect(decide).toHaveBeenCalledTimes(1);
    expect(addMember).toHaveBeenCalledTimes(1);
  });

  test("aceptar: comprueba, agrega al miembro, marca la solicitud y cancela solicitudes e invitaciones pendientes, en ese orden", async () => {
    const calls: string[] = [];
    const decided = joinRequest({ state: "accepted", reviewedBy: "u_owner" });
    const c = container(
      {
        requestById: async () => joinRequest(),
        ensureAcceptable: async () => { calls.push("ensure"); return joinRequest(); },
        decide: async () => { calls.push("decide"); return decided; },
        cancelPending: async () => { calls.push("cancel"); return 0; },
      },
      { addMember: async () => { calls.push("addMember"); return {} as never; } },
      { cancelPending: async () => { calls.push("cancelInvitations"); return 0; } },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    let ok = false;
    await act(async () => { ok = await result.current.decide(true); });
    expect(ok).toBe(true);
    expect(calls.slice(0, 3)).toEqual(["ensure", "addMember", "decide"]);
    expect(calls.slice(3).sort()).toEqual(["cancel", "cancelInvitations"]);
    expect(result.current.request?.state).toBe("accepted");
  });

  test("aceptar agrega al aplicante al proyecto de la solicitud", async () => {
    const addMember = jest.fn().mockResolvedValue({});
    const c = container(
      { requestById: async () => joinRequest({ userId: "u_x", projectId: "p9" }), ensureAcceptable: async () => joinRequest(), decide: async () => joinRequest({ state: "accepted" }), cancelPending: async () => 0 },
      { addMember },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    await act(async () => { await result.current.decide(true); });
    expect(addMember).toHaveBeenCalledWith({ projectId: "p9", userId: "u_x" });
  });

  test("aceptar cancela las invitaciones pendientes de esa persona en ese proyecto", async () => {
    const cancelPending = jest.fn().mockResolvedValue(1);
    const c = container(
      { requestById: async () => joinRequest({ userId: "u_x", projectId: "p9" }), ensureAcceptable: async () => joinRequest(), decide: async () => joinRequest({ state: "accepted" }), cancelPending: async () => 0 },
      { addMember: async () => ({}) as never },
      { cancelPending },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    await act(async () => { await result.current.decide(true); });
    expect(cancelPending).toHaveBeenCalledWith({ projectId: "p9", userId: "u_x" });
  });

  test("si cancelar las invitaciones falla, la aceptación sigue siendo exitosa", async () => {
    const c = container(
      { requestById: async () => joinRequest(), ensureAcceptable: async () => joinRequest(), decide: async () => joinRequest({ state: "accepted" }), cancelPending: async () => 0 },
      { addMember: async () => ({}) as never },
      { cancelPending: async () => { throw new Error("sin red"); } },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    let ok = false;
    await act(async () => { ok = await result.current.decide(true); });
    expect(ok).toBe(true);
    expect(result.current.error).toBeNull();
  });

  test("si el proyecto ya cerró no agrega a nadie y muestra el motivo", async () => {
    const addMember = jest.fn();
    const decide = jest.fn();
    const c = container(
      { requestById: async () => joinRequest(), ensureAcceptable: async () => { throw new Error("Este proyecto está cerrado y ya no recibe solicitudes."); }, decide },
      { addMember },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    let ok = true;
    await act(async () => { ok = await result.current.decide(true); });
    expect(ok).toBe(false);
    expect(addMember).not.toHaveBeenCalled();
    expect(decide).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/cerrado/);
  });

  test("rechazar no toca a los miembros", async () => {
    const addMember = jest.fn();
    const decide = jest.fn().mockResolvedValue(joinRequest({ state: "rejected" }));
    const c = container({ requestById: async () => joinRequest(), decide }, { addMember });
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    await act(async () => { await result.current.decide(false); });
    expect(addMember).not.toHaveBeenCalled();
    expect(decide).toHaveBeenCalledWith({ requestId: "r1", accepted: false, reviewerId: "u_owner" });
  });

  test("si falla al marcar la solicitud, el miembro ya agregado no se duplica al reintentar (addMember es idempotente) y se informa", async () => {
    const decide = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue(joinRequest({ state: "accepted" }));
    const c = container(
      { requestById: async () => joinRequest(), ensureAcceptable: async () => joinRequest(), decide, cancelPending: async () => 0 },
      { addMember: async () => ({}) as never },
    );
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    await act(async () => { await result.current.decide(true); });
    expect(result.current.error).toBe("sin red");
    expect(result.current.request?.state).toBe("pending");
    await act(async () => { await result.current.decide(true); });
    expect(result.current.request?.state).toBe("accepted");
  });

  test("una solicitud que no existe deja un error", async () => {
    const c = container({ requestById: async () => null });
    const { result } = renderHook(() => useApplicantViewModel("zzz"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.error).toBe("No se encontró la solicitud."));
  });

  test("carga el perfil del aplicante y lo nombra con él", async () => {
    const c = container({ requestById: async () => joinRequest() });
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.profile).not.toBeNull());
    expect(result.current.profile?.userId).toBe("u_ana");
    expect(result.current.name).toBe("Ana Ruiz");
  });

  test("si el perfil no se puede leer, deja el error", async () => {
    const c = container({ requestById: async () => joinRequest() }, {}, {}, { profiles: { getProfileOf: async () => { throw new Error("sin red"); } } });
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.error).toBe("sin red"));
    expect(result.current.profile).toBeNull();
  });

  test("una solicitud ya resuelta no se vuelve a resolver", async () => {
    const decide = jest.fn();
    const c = container({ requestById: async () => joinRequest({ state: "accepted" }), decide });
    const { result } = renderHook(() => useApplicantViewModel("r1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.request).not.toBeNull());
    await act(async () => { expect(await result.current.decide(false)).toBe(false); });
    expect(decide).not.toHaveBeenCalled();
  });
});

describe("useJoinRequestsViewModel", () => {
  test("separa pendientes y resueltas, y nombra a cada aplicante con su perfil", async () => {
    const list = [joinRequest({ id: "a" }), joinRequest({ id: "b", userId: "u_bo", state: "rejected" })];
    const c = container(
      { requestsForProject: async () => list },
      {},
      {},
      {
        profiles: { getProfileOf: async (id) => profile({ userId: id, name: id === "u_ana" ? "Ana Ruiz" : "" }) },
        trust: { getCommitmentScores: async () => ({ u_ana: 75 }) },
      },
    );
    const { result } = renderHook(() => useJoinRequestsViewModel("p1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.requests).toHaveLength(2);
    expect(result.current.pending.map((r) => r.id)).toEqual(["a"]);
    expect(result.current.resolved.map((r) => r.id)).toEqual(["b"]);
    await waitFor(() => expect(result.current.nameOf(list[0])).toBe("Ana Ruiz"));
    expect(result.current.summaryOf(list[0])?.commitment).toBe(75);
    // Sin nombre en el perfil queda el genérico.
    await waitFor(() => expect(result.current.nameOf(list[1])).toBe("Aplicante"));
  });

  test("si el perfil o la confianza de alguien fallan, su tarjeta queda sin esos datos", async () => {
    const list = [joinRequest({ id: "a" })];
    const c = container(
      { requestsForProject: async () => list },
      {},
      {},
      { profiles: { getProfileOf: async () => { throw new Error("x"); } }, trust: { getCommitmentScores: async () => { throw new Error("x"); } } },
    );
    const { result } = renderHook(() => useJoinRequestsViewModel("p1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.summaryOf(list[0])).toEqual({ profile: null, commitment: null }));
    expect(result.current.nameOf(list[0])).toBe("Aplicante");
    expect(result.current.error).toBeNull();
  });

  test("un fallo deja el error y reload lo recupera", async () => {
    const requestsForProject = jest.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue([joinRequest()]);
    const c = container({ requestsForProject });
    const { result } = renderHook(() => useJoinRequestsViewModel("p1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.error).toBe("sin red"));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.requests).toHaveLength(1));
    expect(result.current.error).toBeNull();
  });
});

describe("useJoinRequestsViewModel: confianza de los aplicantes", () => {
  test("pide el compromiso de todos con una sola llamada, no una por aplicante", async () => {
    const getCommitmentScores = jest.fn().mockResolvedValue({ u_ana: 75, u_beto: 40 });
    const getTrustMetricsOf = jest.fn();
    const c = container(
      { requestsForProject: async () => [joinRequest({ id: "r1", userId: "u_ana" }), joinRequest({ id: "r2", userId: "u_beto" }), joinRequest({ id: "r3", userId: "u_ana" })] },
      {},
      {},
      { trust: { getCommitmentScores, getTrustMetricsOf } },
    );
    const { result } = renderHook(() => useJoinRequestsViewModel("p1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.summaryOf(result.current.requests[0])?.commitment).toBe(75));
    await waitFor(() => expect(result.current.summaryOf(result.current.requests[1])?.commitment).toBe(40));
    expect(getCommitmentScores).toHaveBeenCalledTimes(1);
    expect(getCommitmentScores).toHaveBeenCalledWith(["u_ana", "u_beto"]);
    expect(getTrustMetricsOf).not.toHaveBeenCalled();
  });

  test("quien no tiene historial queda sin compromiso (no 0)", async () => {
    const c = container(
      { requestsForProject: async () => [joinRequest({ id: "r1", userId: "u_nuevo" })] },
      {},
      {},
      { trust: { getCommitmentScores: async () => ({}) } },
    );
    const { result } = renderHook(() => useJoinRequestsViewModel("p1"), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.summaryOf(result.current.requests[0])).toBeTruthy());
    expect(result.current.summaryOf(result.current.requests[0])?.commitment).toBeNull();
  });
});
