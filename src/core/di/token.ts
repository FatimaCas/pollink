// Un token con el tipo de lo que entrega. El tipo es fantasma (no existe en
// ejecución): sirve para que `register` e `inject` no dejen mezclar un token con
// otra interfaz sin que el compilador proteste.
export type Token<T> = symbol & { readonly __type?: T };

export function token<T>(name: string): Token<T> {
  return Symbol(name) as Token<T>;
}
