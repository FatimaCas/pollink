import { Token } from "./token";

// Contenedor mínimo de inyección: una instancia por token (singletons). Una
// dependencia se registra ya construida (`register`) o con una fábrica que corre
// la primera vez que se pide (`provide`), así no importa el orden de registro.
export class Container {
  private singletons = new Map<symbol, unknown>();
  private factories = new Map<symbol, () => unknown>();

  register<T>(token: Token<T>, instance: T) {
    this.factories.delete(token);
    this.singletons.set(token, instance);
    return this;
  }

  provide<T>(token: Token<T>, factory: () => T) {
    this.singletons.delete(token);
    this.factories.set(token, factory);
    return this;
  }

  resolve<T>(token: Token<T>): T {
    if (!this.singletons.has(token)) {
      const factory = this.factories.get(token);
      if (!factory) throw new Error(`No provider for ${String(token)}`);
      this.singletons.set(token, factory());
    }
    return this.singletons.get(token) as T;
  }
}
