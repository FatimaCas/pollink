import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import React from "react";
import { PaperProvider } from "react-native-paper";

import { Container } from "@/src/core/di/container";
import { DIProvider } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { NO_TRUST, TrustMetrics } from "@/src/features/trust/domain/entities/TrustMetrics";
import { TrustRepository } from "@/src/features/trust/domain/repositories/TrustRepository";
import { TrustIndicators } from "@/src/features/trust/presentation/components/TrustIndicators";
import { TrustPill } from "@/src/features/trust/presentation/components/TrustPill";
import { TrustSection } from "@/src/features/trust/presentation/components/TrustSection";
import { useTrustMetrics } from "@/src/features/trust/presentation/hooks/useTrustMetrics";
import { fake } from "../../support/fake";

const FULL: TrustMetrics = { commitment: 80, onTime: 90, fulfillment: 70, completedProjects: 80, hasHistory: true };

function containerWith(getTrustMetricsOf: TrustRepository["getTrustMetricsOf"]) {
  return new Container().register(TOKENS.TrustRepo, fake<TrustRepository>({ getTrustMetricsOf }, "TrustRepo"));
}

describe("TrustIndicators", () => {
  const wrap = (ui: React.ReactElement) => render(<PaperProvider>{ui}</PaperProvider>);

  test("muestra el valor de cada indicador", () => {
    wrap(<TrustIndicators metrics={FULL} />);
    expect(screen.getByTestId("trustIndicators.commitment.value")).toHaveTextContent("80%");
    expect(screen.getByTestId("trustIndicators.fulfillment.value")).toHaveTextContent("70%");
    expect(screen.getByTestId("trustIndicators.onTime.value")).toHaveTextContent("90%");
    expect(screen.getByTestId("trustIndicators.completedProjects.value")).toHaveTextContent("80%");
  });

  test("sin datos muestra «—» y «Sin datos aún», nunca 0 %", () => {
    wrap(<TrustIndicators metrics={{ ...FULL, onTime: null, commitment: null }} />);
    expect(screen.getByTestId("trustIndicators.onTime.value")).toHaveTextContent("—");
    expect(screen.getByTestId("trustIndicators.commitment.value")).toHaveTextContent("—");
    expect(screen.getAllByText("Sin datos aún")).toHaveLength(2);
  });

  test("un 0 real se muestra como 0 %", () => {
    wrap(<TrustIndicators metrics={{ ...FULL, fulfillment: 0 }} />);
    expect(screen.getByTestId("trustIndicators.fulfillment.value")).toHaveTextContent("0%");
  });

  test("con explicaciones dice qué mide cada uno", () => {
    wrap(<TrustIndicators metrics={FULL} showExplanations />);
    expect(screen.getByText("De las tareas que tomó, cuántas terminó.")).toBeTruthy();
    expect(screen.getByText("De las tareas con fecha límite, cuántas entregó a tiempo.")).toBeTruthy();
  });

  test("sin explicaciones no las pone", () => {
    wrap(<TrustIndicators metrics={FULL} />);
    expect(screen.queryByText("De las tareas que tomó, cuántas terminó.")).toBeNull();
  });

  test("«¿Cómo se calculan?» despliega y oculta las explicaciones", () => {
    wrap(<TrustIndicators metrics={FULL} />);
    fireEvent.press(screen.getByTestId("trustIndicators.toggle"));
    expect(screen.getByText("De las tareas que tomó, cuántas terminó.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("trustIndicators.toggle"));
    expect(screen.queryByText("De las tareas que tomó, cuántas terminó.")).toBeNull();
  });

  test("cada celda anuncia su indicador y su valor", () => {
    wrap(<TrustIndicators metrics={{ ...FULL, onTime: null }} />);
    expect(screen.getByLabelText("Cumplimiento: 70 %")).toBeTruthy();
    expect(screen.getByLabelText("Entrega a tiempo: Sin datos aún")).toBeTruthy();
  });
});

describe("useTrustMetrics", () => {
  const hook = (repo: Container, id = "u2") =>
    renderHook(() => useTrustMetrics(id), { wrapper: ({ children }: { children: React.ReactNode }) => <DIProvider container={repo}>{children}</DIProvider> });

  test("carga los indicadores", async () => {
    const { result } = hook(containerWith(async () => FULL));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.metrics).toEqual(FULL);
  });

  test("un fallo no deja números y reload reintenta", async () => {
    let fail = true;
    const { result } = hook(
      containerWith(async () => {
        if (fail) throw new Error("Sin conexión.");
        return FULL;
      }),
    );
    await waitFor(() => expect(result.current.error).toBe("Sin conexión."));
    expect(result.current.metrics).toBeNull();
    fail = false;
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.metrics).toEqual(FULL));
    expect(result.current.error).toBeNull();
  });

  test("sin userId no consulta nada", async () => {
    const getTrustMetricsOf = jest.fn(async () => FULL);
    const { result } = hook(containerWith(getTrustMetricsOf), "");
    expect(result.current.loading).toBe(false);
    expect(getTrustMetricsOf).not.toHaveBeenCalled();
  });
});

describe("TrustPill", () => {
  const wrap = (ui: React.ReactElement) => render(<PaperProvider>{ui}</PaperProvider>);

  test("muestra el índice general como «NN% Confianza»", () => {
    wrap(<TrustPill score={80} />);
    expect(screen.getByText("80% Confianza")).toBeTruthy();
  });

  test("sin datos muestra «—»", () => {
    wrap(<TrustPill score={null} />);
    expect(screen.getByText("— Confianza")).toBeTruthy();
  });
});

describe("TrustSection", () => {
  const wrap = (props: Partial<React.ComponentProps<typeof TrustSection>> = {}) =>
    render(
      <PaperProvider>
        <TrustSection metrics={FULL} loading={false} error={null} onRetry={() => {}} own {...props} />
      </PaperProvider>,
    );

  test("con historial muestra los indicadores", () => {
    wrap();
    expect(screen.getByText("Confianza")).toBeTruthy();
    expect(screen.getByTestId("trustIndicators.commitment.value")).toHaveTextContent("80%");
  });

  test("mientras carga por primera vez muestra el indicador de carga", () => {
    wrap({ metrics: null, loading: true });
    expect(screen.getByTestId(TrustSection.loadingKey)).toBeTruthy();
    expect(screen.queryByTestId("trustIndicators")).toBeNull();
  });

  test("sin historial lo dice con la persona gramatical de quien mira", () => {
    wrap({ metrics: NO_TRUST });
    expect(screen.getByText("Todavía no hay indicadores")).toBeTruthy();
    expect(screen.getByText("Aparecen cuando colabores en un proyecto.")).toBeTruthy();
  });

  test("en el de otra persona usa la tercera persona", () => {
    wrap({ metrics: NO_TRUST, own: false });
    expect(screen.getByText("Aparecen cuando colabora en un proyecto.")).toBeTruthy();
  });

  test("si falla no muestra números y ofrece reintentar", () => {
    const onRetry = jest.fn();
    wrap({ metrics: null, error: "No pudimos calcular los indicadores.", onRetry });
    expect(screen.getByTestId(TrustSection.errorKey)).toBeTruthy();
    expect(screen.queryByTestId("trustIndicators")).toBeNull();
    fireEvent.press(screen.getByTestId(TrustSection.retryKey));
    expect(onRetry).toHaveBeenCalled();
  });
});
