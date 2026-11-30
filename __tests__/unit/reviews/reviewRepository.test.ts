import { DummyData } from "@/src/core/data/dummyData";
import { TABLES } from "@/src/core/roble/tables";
import { ReviewInMemoryDataSource } from "@/src/features/reviews/data/datasources/ReviewInMemoryDataSource";
import { ReviewRepositoryImpl } from "@/src/features/reviews/data/repositories/ReviewRepositoryImpl";
import { cleanReviewBody, isEdited, REVIEW_MAX_LENGTH, reviewBodyError } from "@/src/features/reviews/domain/entities/MemberReview";
import { ReviewsFailure } from "@/src/features/reviews/domain/ReviewsFailure";

// Ana creó «p1» (cerrado); Beto sigue en el equipo, Carla salió y volvió a
// salir (dos estancias terminadas). «p2» sigue abierto.
function setup(now = () => new Date("2026-11-20T10:00:00Z")) {
  const data = new DummyData({ latencyMs: 0 });
  data.session = { userId: "ana" };
  data.table(TABLES.project).push(
    { _id: "p1", _owner: "ana", title: "Huerta", status: "closed" },
    { _id: "p2", _owner: "ana", title: "Radio", status: "open" },
  );
  data.table(TABLES.projectMember).push(
    { _id: "m1", project_id: "p1", user_id: "ana", role: { name: "owner" }, status: "active" },
    { _id: "m2", project_id: "p1", user_id: "beto", role: { name: "collaborator" }, status: "active" },
    { _id: "m3", project_id: "p1", user_id: "carla", role: { name: "collaborator" }, status: "left" },
    { _id: "m4", project_id: "p1", user_id: "carla", role: { name: "collaborator" }, status: "removed" },
    { _id: "m5", project_id: "p2", user_id: "beto", role: { name: "collaborator" }, status: "active" },
  );
  let clock = now;
  const repo = new ReviewRepositoryImpl(new ReviewInMemoryDataSource(data), () => clock());
  return { data, repo, setClock: (next: () => Date) => (clock = next) };
}

const save = (repo: ReviewRepositoryImpl, over: Partial<Parameters<ReviewRepositoryImpl["saveReview"]>[0]> = {}) =>
  repo.saveReview({ projectId: "p1", revieweeId: "beto", reviewerId: "ana", body: "Cumplió todo.", ...over });

describe("reviewableMembers", () => {
  test("todos los que estuvieron, una vez cada quien y sin el creador; marca a quien ya no está", async () => {
    const { repo } = setup();
    const team = await repo.reviewableMembers("p1");
    expect(team).toEqual([
      { userId: "beto", left: false },
      { userId: "carla", left: true },
    ]);
  });
});

describe("saveReview", () => {
  test("guarda la reseña firmada por quien tiene la sesión (_owner) y con fechas", async () => {
    const { repo, data } = setup();
    const saved = await save(repo, { body: "  Cumplió   todo.  " });
    expect(saved).toMatchObject({ projectId: "p1", revieweeId: "beto", reviewerId: "ana", body: "Cumplió   todo." });
    expect(data.table(TABLES.memberReview)).toEqual([
      expect.objectContaining({ _owner: "ana", project_id: "p1", reviewee_id: "beto", createdAt: "2026-11-20T10:00:00.000Z", updatedAt: "2026-11-20T10:00:00.000Z" }),
    ]);
  });

  test("guardar otra vez la edita en vez de duplicarla", async () => {
    const { repo, data, setClock } = setup();
    await save(repo);
    setClock(() => new Date("2026-11-22T10:00:00Z"));
    const edited = await save(repo, { body: "Cumplió todo y ayudó a los demás." });
    expect(data.table(TABLES.memberReview)).toHaveLength(1);
    expect(edited.body).toBe("Cumplió todo y ayudó a los demás.");
    expect(isEdited(edited)).toBe(true);
    expect(data.table(TABLES.memberReview)[0]).toMatchObject({ createdAt: "2026-11-20T10:00:00.000Z", updatedAt: "2026-11-22T10:00:00.000Z" });
  });

  test("se puede reseñar a quien ya salió del proyecto", async () => {
    const { repo } = setup();
    await expect(save(repo, { revieweeId: "carla" })).resolves.toMatchObject({ revieweeId: "carla" });
  });

  test.each([
    ["el proyecto sigue abierto", { projectId: "p2" }, /cuando cierres el proyecto/],
    ["no es el creador", { reviewerId: "beto", revieweeId: "carla" }, /Solo el creador/],
    ["se reseña a sí mismo", { revieweeId: "ana" }, /a ti mismo/],
    ["la persona no participó", { revieweeId: "dayana" }, /no participó/],
    ["el proyecto no existe", { projectId: "p9" }, /ya no existe/],
    ["el texto está vacío", { body: "   \n  " }, /Escribe la reseña/],
    ["el texto es muy largo", { body: "a".repeat(REVIEW_MAX_LENGTH + 1) }, /no puede pasar de/],
    ["no hay cuenta", { reviewerId: "" }, /Necesitas una cuenta/],
  ])("no guarda si %s", async (_, over, message) => {
    const { repo, data } = setup();
    await expect(save(repo, over)).rejects.toThrow(message);
    await expect(save(repo, over)).rejects.toBeInstanceOf(ReviewsFailure);
    expect(data.table(TABLES.memberReview)).toHaveLength(0);
  });
});

describe("lecturas", () => {
  test("reviewsOf trae las que recibió la persona, la más reciente primero", async () => {
    const { repo, data } = setup();
    data.table(TABLES.memberReview).push(
      { _id: "r1", _owner: "ana", project_id: "p1", reviewee_id: "beto", body: "Vieja", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" },
      { _id: "r2", _owner: "xio", project_id: "p7", reviewee_id: "beto", body: "Nueva", createdAt: "2026-06-01T00:00:00Z", updatedAt: "2026-06-01T00:00:00Z" },
      { _id: "r3", _owner: "ana", project_id: "p1", reviewee_id: "carla", body: "De otra", createdAt: "2026-06-01T00:00:00Z", updatedAt: "2026-06-01T00:00:00Z" },
      // Sin texto: no se muestra.
      { _id: "r4", _owner: "ana", project_id: "p1", reviewee_id: "beto", body: "  ", createdAt: "2026-07-01T00:00:00Z", updatedAt: "2026-07-01T00:00:00Z" },
    );
    expect((await repo.reviewsOf("beto")).map((r) => r.body)).toEqual(["Nueva", "Vieja"]);
    expect(await repo.reviewsOf("")).toEqual([]);
  });

  test("reviewsForProject deja una por persona aunque haya duplicados (vale la última)", async () => {
    const { repo, data } = setup();
    data.table(TABLES.memberReview).push(
      { _id: "r1", _owner: "ana", project_id: "p1", reviewee_id: "beto", body: "Primera", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" },
      { _id: "r2", _owner: "ana", project_id: "p1", reviewee_id: "beto", body: "Segunda", createdAt: "2026-02-01T00:00:00Z", updatedAt: "2026-02-01T00:00:00Z" },
    );
    expect((await repo.reviewsForProject("p1")).map((r) => r.body)).toEqual(["Segunda"]);
  });
});

describe("reglas del texto", () => {
  test("cleanReviewBody recorta líneas y deja como mucho una línea en blanco seguida", () => {
    expect(cleanReviewBody("  Hola  \r\n\r\n\r\n\r\n  mundo ")).toBe("Hola\n\nmundo");
  });

  test("reviewBodyError acepta el largo máximo exacto", () => {
    expect(reviewBodyError("a".repeat(REVIEW_MAX_LENGTH))).toBeNull();
  });

  test("isEdited ignora diferencias de menos de un minuto", () => {
    const at = new Date("2026-01-01T00:00:00Z");
    const base = { id: "r", projectId: "p", reviewerId: "a", revieweeId: "b", body: "x", createdAt: at };
    expect(isEdited({ ...base, updatedAt: new Date(at.getTime() + 30_000) })).toBe(false);
    expect(isEdited({ ...base, updatedAt: new Date(at.getTime() + 120_000) })).toBe(true);
    expect(isEdited({ ...base, updatedAt: null })).toBe(false);
  });
});

test("reconoce al creador aunque `role` llegue como texto JSON o suelto", async () => {
  const data = new DummyData({ latencyMs: 0 });
  data.table(TABLES.project).push({ _id: "p1", _owner: "otra", status: "closed" });
  data.table(TABLES.projectMember).push(
    { _id: "m1", project_id: "p1", user_id: "ana", role: '{"name":"owner"}', status: "active" },
    { _id: "m2", project_id: "p1", user_id: "teo", role: "creador", status: "active" },
    { _id: "m3", project_id: "p1", user_id: "beto", role: "raro", status: "active" },
  );
  const repo = new ReviewRepositoryImpl(new ReviewInMemoryDataSource(data));
  expect(await repo.reviewableMembers("p1")).toEqual([{ userId: "beto", left: false }]);
});
