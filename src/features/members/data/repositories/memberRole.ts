import { MemberRole } from "../../domain/entities/MemberStay";

// El nombre del papel dentro de la columna `role` (jsonb). Acepta objeto o
// texto JSON, y cualquier cosa que no se reconozca cuenta como colaborador:
// nunca se promueve a nadie a creador por un valor raro.
export function roleOf(raw: unknown): MemberRole {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      value = { name: value };
    }
  }
  const name =
    value && typeof value === "object" ? String((value as { name?: unknown }).name ?? "") : "";
  return name === "owner" || name === "creador" ? "owner" : "collaborator";
}
