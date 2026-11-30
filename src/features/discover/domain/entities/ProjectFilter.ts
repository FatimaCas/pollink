import { normalizeLabel } from "@/src/core/utils/normalizeLabel";
import { DiscoverProject, isOpen } from "./DiscoverProject";

// Los filtros de Descubrir (spec 04, ampliada a varias opciones). `careers` y
// `skills` son claves normalizadas; una lista vacía es «Todas». Dentro de cada
// lista basta con una coincidencia (O); entre carreras, habilidades y «solo
// abiertos» se exigen todas (Y).
export interface ProjectFilter {
  careers: string[];
  skills: string[];
  onlyOpen: boolean;
}

export const NO_FILTER: ProjectFilter = { careers: [], skills: [], onlyOpen: false };

export interface FilterOption {
  key: string;
  // La variante visible: la más frecuente, y en empate la primera alfabéticamente.
  label: string;
  count: number;
}

export interface FilterOptions {
  careers: FilterOption[];
  skills: FilterOption[];
}

export const EMPTY_OPTIONS: FilterOptions = { careers: [], skills: [] };

// Cuántos filtros hay puestos: cada carrera, cada habilidad y «solo abiertos».
export function activeCount(filter: ProjectFilter): number {
  return filter.careers.length + filter.skills.length + (filter.onlyOpen ? 1 : 0);
}

// Pone o quita una clave de una lista, sin repetir y conservando el orden.
export function toggleKey(keys: readonly string[], key: string): string[] {
  return keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key];
}

// Deja en el filtro solo las carreras y habilidades que siguen ofreciéndose.
// Así quitar una carrera suelta únicamente las habilidades que ya no tiene
// ninguna de las carreras que quedan, no todas.
export function keepOffered(filter: ProjectFilter, options: FilterOptions): ProjectFilter {
  const careers = filter.careers.filter((k) => options.careers.some((o) => o.key === k));
  const skills = filter.skills.filter((k) => options.skills.some((o) => o.key === k));
  return careers.length === filter.careers.length && skills.length === filter.skills.length ? filter : { ...filter, careers, skills };
}

// ¿El proyecto cumple el filtro? Misma regla que el SQL del servidor; sirve para
// pruebas y para el modo en memoria.
export function matchesFilter(project: DiscoverProject, filter: ProjectFilter): boolean {
  if (filter.onlyOpen && !isOpen(project)) return false;
  if (filter.careers.length > 0 && !project.jobs.some((j) => filter.careers.includes(normalizeLabel(j)))) return false;
  if (filter.skills.length > 0 && !project.skills.some((s) => filter.skills.includes(normalizeLabel(s)))) return false;
  return true;
}
