import { Row, toStringList } from "@/src/core/roble/guard";
import { normalizeLabel } from "@/src/core/utils/normalizeLabel";

type FeedParams = { careers: string[]; skills: string[]; onlyOpen: boolean; limit: number; offset: number };

// Lo que hacen en Roble las consultas guardadas `proyectos_filtrados`,
// `buscar_proyectos` y `opciones_filtros_proyectos`, hecho en JS sobre las filas
// de `project` y `project_member`. Lo usan el modo local y la lectura pública
// (sin sesión las consultas guardadas responden 401, pero estas dos tablas son
// públicas). Debe seguir coincidiendo con los SQL de `roble_queries/`.
//
// `members` es `null` si no se pudieron leer (p. ej. `project_member` no está
// configurada como pública en Roble): los proyectos salen igual, sin el número
// de miembros (`member_count` nulo, la tarjeta no lo muestra).
export function searchProjects(projects: Row[], members: Row[] | null, params: FeedParams & { text: string }): Row[] {
  const { text, careers, skills, onlyOpen, limit, offset } = params;
  const matching = projects
    .filter((p) => !text || normalizeLabel(`${p.title ?? ""} ${p.description ?? ""}`).includes(text))
    .filter((p) => !onlyOpen || p.status === "open")
    .filter((p) => careers.length === 0 || toStringList(p.jobs).some((j) => careers.includes(normalizeLabel(j))))
    .filter((p) => skills.length === 0 || toStringList(p.skills).some((s) => skills.includes(normalizeLabel(s))))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(a._id).localeCompare(String(b._id)));
  return matching.slice(offset, offset + limit).map((p) => ({
    ...p,
    member_count: members ? members.filter((m) => m.project_id === p._id && m.status === "active").length : null,
    total: matching.length,
  }));
}

export function filterOptions(projects: Row[], params: { careers: string[]; onlyOpen: boolean }): Row[] {
  const { careers, onlyOpen } = params;
  const base = projects.filter((p) => !onlyOpen || p.status === "open");
  const rows: Row[] = [];
  const collect = (kind: "career" | "skill", list: Row[], pick: (p: Row) => string[]) => {
    const variants = new Map<string, Map<string, number>>();
    const counted = new Map<string, number>();
    for (const p of list) {
      const keys = new Set<string>();
      for (const label of pick(p)) {
        const key = normalizeLabel(label);
        if (!key) continue;
        const labels = variants.get(key) ?? new Map<string, number>();
        labels.set(label, (labels.get(label) ?? 0) + 1);
        variants.set(key, labels);
        keys.add(key);
      }
      for (const key of keys) counted.set(key, (counted.get(key) ?? 0) + 1);
    }
    for (const [key, labels] of variants) {
      // La variante más frecuente; en empate, la primera alfabéticamente.
      const [label] = [...labels].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      rows.push({ kind, key, label, project_count: counted.get(key) });
    }
  };
  collect("career", base, (p) => toStringList(p.jobs));
  const withCareer =
    careers.length > 0 ? base.filter((p) => toStringList(p.jobs).some((j) => careers.includes(normalizeLabel(j)))) : base;
  collect("skill", withCareer, (p) => toStringList(p.skills));
  return rows;
}
