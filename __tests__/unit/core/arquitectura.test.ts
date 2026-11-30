import fs from "fs";
import path from "path";

// Las reglas de capas de CONVENTIONS.md, vigiladas en vez de confiadas a la
// revisión. Lee los imports de `src/` (sin ejecutar nada) y falla si una capa
// importa lo que no debe.
//
//   R1 `core` no depende de ninguna feature (salvo la raíz de composición).
//   R2 una feature puede importar el `domain/` de otra, nunca su `data/`.
//   R3 `domain/` es puro: sin React, Roble, ni `data/` o `presentation/`.
//   R4 `presentation/` no toca `data/` (habla con `domain/` por DI).
//   R5 Roble (`roble-client`, `core/roble/RobleClient`) solo vive en `data/`,
//      `core/roble`, `core/di` y el `di.ts` de cada feature
//      (la raíz de composición que construye los datasources).
//
// DEUDA: lo ya roto va en `KNOWN` para que la prueba pase hoy. Es un trinquete:
// una violación nueva falla, y una de `KNOWN` que se arregla también falla
// hasta borrarla de la lista, así la lista solo puede encogerse.

const SRC = path.join(__dirname, "../../../src");

// Raíz de composición: el único lugar de `core` que conoce a todas las features.
const COMPOSITION_ROOT = [
  "core/di/appContainer.ts",
  "core/di/localContainer.ts",
  "core/data/localSeed.ts", // PR9a: moverlo junto a localContainer
];

// Deuda conocida: "<archivo> -> <import>" (rutas relativas a src/).
const KNOWN: string[] = [
  // PR1: RemoteImage sale a core con un puerto inyectado.
  "core/components/PersonAvatar.tsx -> features/files/presentation/components/RemoteImage",
];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const IMPORT = /(?:from|import|require)\s*\(?\s*["']([^"']+)["']/g;

function importsOf(file: string): string[] {
  const source = fs.readFileSync(file, "utf8");
  return [...source.matchAll(IMPORT)].map((m) => m[1]);
}

// Devuelve la ruta relativa a src/ sin extensión, o null si es un paquete.
function resolveInternal(from: string, spec: string): string | null {
  let abs: string;
  if (spec.startsWith("@/src/")) abs = path.join(SRC, spec.slice("@/src/".length));
  else if (spec.startsWith(".")) abs = path.resolve(path.dirname(from), spec);
  else return null;
  return path.relative(SRC, abs).split(path.sep).join("/");
}

type Where = { layer: "core" | "feature" | "other"; feature?: string; part?: string };

function whereIs(rel: string): Where {
  const parts = rel.split("/");
  if (parts[0] === "core") return { layer: "core" };
  if (parts[0] === "features") return { layer: "feature", feature: parts[1], part: parts[2] };
  return { layer: "other" };
}

type Edge = { file: string; spec: string; target: string | null };

const edges: Edge[] = sourceFiles(SRC).flatMap((file) => {
  const rel = path.relative(SRC, file).split(path.sep).join("/");
  return importsOf(file).map((spec) => ({ file: rel, spec, target: resolveInternal(file, spec) }));
});

const REACT = /^(react|react-native|react-native-paper|expo|expo-.*|@expo\/.*|@react-navigation\/.*)$/;
const ROBLE_PKG = /^(roble|roble-client)(\/.*)?$/;

function violations(): string[] {
  const out: string[] = [];
  for (const { file, spec, target } of edges) {
    const from = whereIs(file);
    const to = target ? whereIs(target) : null;
    const label = `${file} -> ${target ?? spec}`;

    // R1
    if (from.layer === "core" && to?.layer === "feature" && !COMPOSITION_ROOT.includes(file)) {
      out.push(`R1 core no importa features: ${label}`);
    }
    // R2
    if (from.layer === "feature" && to?.layer === "feature" && to.part === "data" && to.feature !== from.feature) {
      out.push(`R2 una feature no importa el data/ de otra: ${label}`);
    }
    // R3
    if (from.layer === "feature" && from.part === "domain") {
      if (!target && (REACT.test(spec) || ROBLE_PKG.test(spec))) out.push(`R3 domain/ es puro (sin React ni Roble): ${label}`);
      if (to?.layer === "feature" && (to.part === "data" || to.part === "presentation")) {
        out.push(`R3 domain/ no importa data/ ni presentation/: ${label}`);
      }
      if (target?.startsWith("core/roble")) out.push(`R3 domain/ no importa core/roble: ${label}`);
    }
    // R4
    if (from.layer === "feature" && from.part === "presentation" && to?.layer === "feature" && to.part === "data") {
      out.push(`R4 presentation/ no importa data/: ${label}`);
    }
    // R5
    const roble = (!target && ROBLE_PKG.test(spec)) || target === "core/roble/RobleClient";
    const robleHome = (from.layer === "feature" && from.part === "data") || file.startsWith("core/roble/") || file.startsWith("core/di/") || /^features\/[^/]+\/di\.ts$/.test(file);
    if (roble && !robleHome) out.push(`R5 Roble solo en data/, core/roble, core/di y di.ts: ${label}`);
  }
  return out;
}

const known = new Set(KNOWN);
const found = violations();

test("las capas respetan CONVENTIONS.md (sin violaciones nuevas)", () => {
  const nuevas = found.filter((v) => ![...known].some((k) => v.endsWith(k)));
  expect(nuevas).toEqual([]);
});

test("la deuda conocida sigue existiendo (si se arregló, borrarla de KNOWN)", () => {
  const vigentes = [...known].filter((k) => found.some((v) => v.endsWith(k)));
  expect([...known].filter((k) => !vigentes.includes(k))).toEqual([]);
});

test("el analizador ve los imports (guarda contra un test vacío)", () => {
  expect(edges.length).toBeGreaterThan(500);
  expect(edges.some((e) => e.target?.startsWith("features/"))).toBe(true);
});
