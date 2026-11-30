import { authRoutesOnTop, closeAuthFlow, loginIsBelow } from "@/src/navigation/authFlow";

const r = (...names: string[]) => names.map((name) => ({ name }));

describe("authRoutesOnTop", () => {
  test.each([
    [["Tabs", "ProjectDetail", "Register"], 1], // desde el diálogo «necesitas una cuenta»
    [["Tabs", "ProjectDetail", "Login", "Register"], 2], // Login → «No tengo cuenta»
    [["Tabs", "Login"], 1],
    [["Tabs", "ProjectDetail"], 0],
    [["Tabs", "Login", "ProjectDetail"], 0], // solo cuentan las de arriba
  ])("%j → %i", (names, expected) => {
    expect(authRoutesOnTop(r(...names))).toBe(expected);
  });
});

describe("closeAuthFlow", () => {
  const navWith = (names: string[]) => ({ getState: () => ({ routes: r(...names) }), dispatch: jest.fn() });

  test("saca solo las pantallas de auth, no la del proyecto que había debajo", () => {
    const nav = navWith(["Tabs", "ProjectDetail", "Register"]);
    closeAuthFlow(nav);
    expect(nav.dispatch.mock.calls[0][0]).toMatchObject({ type: "POP", payload: { count: 1 } });
  });

  test("con Login debajo de Register saca las dos", () => {
    const nav = navWith(["Tabs", "ProjectDetail", "Login", "Register"]);
    closeAuthFlow(nav);
    expect(nav.dispatch.mock.calls[0][0]).toMatchObject({ type: "POP", payload: { count: 2 } });
  });

  test("sin pantallas de auth arriba no hace nada", () => {
    const nav = navWith(["Tabs", "ProjectDetail"]);
    closeAuthFlow(nav);
    expect(nav.dispatch).not.toHaveBeenCalled();
  });
});

test("loginIsBelow", () => {
  expect(loginIsBelow(r("Tabs", "Login", "Register"))).toBe(true);
  expect(loginIsBelow(r("Tabs", "ProjectDetail", "Register"))).toBe(false);
  expect(loginIsBelow(r("Register"))).toBe(false);
});
