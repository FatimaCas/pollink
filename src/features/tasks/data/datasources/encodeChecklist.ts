import { Row } from "@/src/core/roble/guard";

// Roble rechaza una lista nativa en una columna jsonb: el checklist viaja como
// texto JSON, igual que `jobs` y `skills` de los proyectos.
export function encodeChecklist(fields: Row): Row {
  return Array.isArray(fields.checklist) ? { ...fields, checklist: JSON.stringify(fields.checklist) } : fields;
}
