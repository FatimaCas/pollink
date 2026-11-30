import { initialsOf } from "@/src/core/utils/formatters";

// Las iniciales que pinta `PersonAvatar`: primera y última palabra.
describe("initialsOf", () => {
  test.each([
    ["Andrés Torres", "AT"],
    ["  laura  ", "L"],
    ["Ana María de la Cruz", "AC"],
    ["émile zola", "ÉZ"],
    ["😀 Ana", "😀A"],
    ["", "?"],
    ["   ", "?"],
  ])("%j → %s", (name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });
});
