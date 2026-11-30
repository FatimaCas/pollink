import { guardRoble, parseDate, Row, textOrNull, toNumber } from "@/src/core/roble/guard";
import { Clock, systemClock } from "@/src/core/utils/clock";
import { cleanLabels, draftError, Project, ProjectDraft } from "../../domain/entities/Project";
import { projectStatusOf } from "../../domain/entities/ProjectStatus";
import { ProjectsFailure } from "../../domain/ProjectsFailure";
import { ProjectRepository } from "../../domain/repositories/ProjectRepository";
import { ProjectDataSource } from "../datasources/ProjectDataSource";

// Proyectos: decide y traduce, no habla con Roble.
export class ProjectRepositoryImpl implements ProjectRepository {
  constructor(
    private readonly source: ProjectDataSource,
    private readonly clock: Clock = systemClock,
  ) {}

  async getProject(projectId: string) {
    if (!projectId) return null;
    const row = await this.guard(() => this.source.readProject(projectId));
    if (!row) return null;
    const [project] = await this.withCounts([row]);
    return project;
  }

  async getProjects(projectIds: readonly string[]) {
    return this.projectsByIds(projectIds);
  }

  async getProjectsByOwner(ownerId: string) {
    return this.projectsOwnedBy(ownerId);
  }

  // `members`: cómo obtener la tabla `project_member` entera (se lee una sola vez
  // por operación, y solo si hace falta), para no repetir la lectura.
  private async projectsByIds(projectIds: readonly string[], members?: () => Promise<Row[]>) {
    const ids = unique(projectIds);
    if (ids.length === 0) return [];
    const rows = await this.rowsByIds(ids);
    return this.withCounts(rows, members);
  }

  // Una consulta para todos los ids; sin ella (no registrada, sin permiso o
  // fallida) o con un solo id, una lectura por proyecto.
  private async rowsByIds(ids: string[]): Promise<Row[]> {
    const batch = ids.length > 1 ? this.source.readProjectsByIds : undefined;
    if (batch) {
      try {
        const rows = await batch.call(this.source, ids);
        // En el orden pedido, sin las que no llegaron.
        const byId = new Map(rows.map((r) => [idOf(r), r]));
        return ids.flatMap((id) => byId.get(id) ?? []);
      } catch {
        // cae al camino de una lectura por proyecto
      }
    }
    const rows = await Promise.all(ids.map((id) => this.guard(() => this.source.readProject(id))));
    return rows.filter((r): r is Row => r !== null);
  }

  // Miembros activos por proyecto desde la consulta guardada; `null` si no hay
  // o falla (entonces se cuenta con la tabla como antes).
  private async countsByQuery(ids: string[]): Promise<Map<string, number> | null> {
    const batch = this.source.readMemberCounts;
    if (!batch) return null;
    try {
      const counts = new Map<string, number>();
      for (const r of await batch.call(this.source, ids)) counts.set(String(r.project_id ?? ""), toNumber(r.member_count));
      return counts;
    } catch {
      return null;
    }
  }

  private async projectsOwnedBy(ownerId: string, members?: () => Promise<Row[]>) {
    if (!ownerId) return [];
    const rows = await this.guard(() => this.source.readProjects({ _owner: ownerId }));
    return newestFirst(await this.withCounts(rows, members));
  }

  async getProjectsOfPerson(userId: string) {
    return this.createdAndJoined(userId, (status) => status === "active");
  }

  async getProjectsParticipatedBy(userId: string) {
    return this.createdAndJoined(userId, () => true);
  }

  async createProject({ draft, ownerId }: { draft: ProjectDraft; ownerId: string }) {
    if (!ownerId) throw new ProjectsFailure("Necesitas una cuenta para crear un proyecto.");
    const clean = this.validDraft(draft);
    const row = await this.guard(() =>
      this.source.createProject({
        ...clean,
        // La columna no admite nulos: sin foto va vacía.
        imageUrl: draft.imageRef ?? "",
        status: "open",
        progress: 0,
        total_tasks: 0,
        // Roble no tiene valores por defecto y `proyectos_filtrados` ordena por él.
        createdAt: this.clock().toISOString(),
      }),
    );
    // Recién creado no tiene miembros: el creador lo agrega quien llama.
    return toProject({ _owner: ownerId, ...row }, 0);
  }

  async updateBasicInfo({ projectId, draft }: { projectId: string; draft: ProjectDraft }) {
    const clean = this.validDraft(draft);
    const current = await this.mustGet(projectId);
    if (current.status === "closed") throw new ProjectsFailure("El proyecto está cerrado: ya no se puede editar.");
    const photo = draft.imageRef === undefined ? {} : { imageUrl: draft.imageRef ?? "" };
    await this.guard(() => this.source.updateProject(projectId, { ...clean, ...photo }));
    return this.mustGet(projectId);
  }

  async closeProject(projectId: string) {
    const current = await this.mustGet(projectId);
    if (current.status === "closed") return current;
    await this.guard(() => this.source.updateProject(projectId, { status: "closed" }));
    return this.mustGet(projectId);
  }

  async deleteProject(projectId: string) {
    if (!projectId) return;
    await this.guard(() => this.source.deleteProject(projectId));
  }

  // ─── Ayudas ───────────────────────────────────────────────────────────────

  // Los creados por la persona (más nuevos primero) y luego aquellos donde
  // tiene una estancia que cumple `keep`, sin repetir.
  private async createdAndJoined(userId: string, keep: (status: string) => boolean) {
    if (!userId) return [];
    // Contar miembros de varios proyectos lee `project_member` entera: se lee
    // una vez (en paralelo con lo demás) y sirve a los creados y a los de
    // colaboración. Antes eran dos lecturas de la tabla por llamada.
    // Perezoso: con uno o ningún proyecto no se lee (basta lo filtrado).
    let cached: Promise<Row[]> | null = null;
    const everyone = () => (cached ??= this.guard(() => this.source.readMembers()));
    const [owned, stays] = await Promise.all([
      this.projectsOwnedBy(userId, everyone),
      this.guard(() => this.source.readMembers({ user_id: userId })),
    ]);
    const ownedIds = new Set(owned.map((p) => p.id));
    const joinedIds = stays
      .filter((s) => keep(String(s.status ?? "")))
      .map((s) => String(s.project_id ?? ""))
      .filter((id) => id !== "" && !ownedIds.has(id));
    return [...owned, ...newestFirst(await this.projectsByIds(joinedIds, everyone))];
  }

  // Convierte filas en proyectos con `memberCount`. Con un solo proyecto lee
  // solo sus miembros; con varios, la tabla una vez.
  private async withCounts(rows: Row[], allMembers?: () => Promise<Row[]>): Promise<Project[]> {
    const valid = rows.filter((r) => idOf(r) !== "");
    if (valid.length === 0) return [];
    if (valid.length > 1) {
      const counts = await this.countsByQuery(valid.map(idOf));
      if (counts) return valid.map((r) => toProject(r, counts.get(idOf(r)) ?? 0));
    }
    const filters = valid.length === 1 ? { project_id: idOf(valid[0]) } : undefined;
    // Con varios proyectos y la tabla ya leída, se reutiliza; con uno solo se lee
    // solo lo suyo (más barato que la tabla).
    const members = await (valid.length > 1 && allMembers ? allMembers() : this.guard(() => this.source.readMembers(filters)));
    const counts = activeCounts(members);
    return valid.map((r) => toProject(r, counts.get(idOf(r)) ?? 0));
  }

  private async mustGet(projectId: string) {
    const project = await this.getProject(projectId);
    if (!project) throw new ProjectsFailure("El proyecto ya no existe.");
    return project;
  }

  private validDraft(draft: ProjectDraft) {
    const error = draftError(draft);
    if (error) throw new ProjectsFailure(error);
    return {
      title: draft.title.trim(),
      description: draft.description.trim(),
      jobs: cleanLabels(draft.jobs),
      skills: cleanLabels(draft.skills),
    };
  }

  private guard<T>(action: () => Promise<T>) {
    return guardRoble(action, (message) => new ProjectsFailure(message), {
      notFound: "El proyecto ya no existe.",
    });
  }
}

function idOf(row: Row) {
  return String(row._id ?? row.id ?? "");
}

function toProject(row: Row, memberCount: number): Project {
  return {
    id: idOf(row),
    ownerId: textOrNull(row._owner) ?? "",
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    jobs: cleanLabels(decodeList(row.jobs)),
    skills: cleanLabels(decodeList(row.skills)),
    imageUrl: textOrNull(row.imageUrl),
    status: projectStatusOf(row.status),
    memberCount,
    progress: Math.min(100, Math.max(0, toNumber(row.progress))),
    totalTasks: Math.max(0, toNumber(row.total_tasks)),
    createdAt: instant(row.createdAt),
  };
}

// Miembros activos por proyecto. Roble no garantiza unicidad: una persona
// cuenta una sola vez por proyecto.
function activeCounts(members: Row[]): Map<string, number> {
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const m of members) {
    const projectId = String(m.project_id ?? "");
    const userId = String(m.user_id ?? "");
    if (m.status !== "active" || projectId === "" || userId === "") continue;
    const key = `${projectId}/${userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    counts.set(projectId, (counts.get(projectId) ?? 0) + 1);
  }
  return counts;
}

// `jobs` y `skills` son jsonb: llegan como lista o como texto JSON. Lo que no
// calza da una lista vacía: una fila mal guardada no debe tumbar la lista.
function decodeList(raw: unknown): string[] {
  if (typeof raw === "string") {
    const text = raw.trim();
    if (text === "") return [];
    try {
      return decodeList(JSON.parse(text));
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string | number => typeof v === "string" || typeof v === "number").map(String);
}

// `timestamptz` llega como texto ISO; lo ilegible o vacío es «sin fecha».
function instant(value: unknown): Date | null {
  const text = textOrNull(value);
  if (text === null) return null;
  const date = parseDate(text, new Date(NaN));
  return Number.isNaN(date.getTime()) ? null : date;
}

function newestFirst(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
}

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id) => id !== ""))];
}
