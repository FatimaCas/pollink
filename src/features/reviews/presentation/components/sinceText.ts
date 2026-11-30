import { Formatters } from "@/src/core/utils/formatters";

// «hace 3 d» o, si pasó más de un mes, «el 9 nov 2026».
export function sinceText(date: Date, now: Date = new Date()): string {
  const relative = Formatters.relative(date, now);
  return relative.startsWith("hace") || relative === "ahora" ? relative : `el ${relative}`;
}
