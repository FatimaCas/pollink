import { Container } from "@/src/core/di/container";
import { token } from "@/src/core/di/token";

const A = token<{ name: string }>("A");
const B = token<{ a: { name: string } }>("B");

test("provide arma la dependencia al pedirla, no al registrarla", () => {
  const c = new Container();
  const factory = jest.fn(() => ({ a: c.resolve(A) }));
  // B depende de A y se registra antes: con `register` esto fallaría.
  c.provide(B, factory);
  c.register(A, { name: "a" });
  expect(factory).not.toHaveBeenCalled();
  expect(c.resolve(B).a.name).toBe("a");
  expect(c.resolve(B)).toBe(c.resolve(B));
  expect(factory).toHaveBeenCalledTimes(1);
});

test("resolver sin registrar lanza", () => {
  expect(() => new Container().resolve(A)).toThrow("No provider for");
});
