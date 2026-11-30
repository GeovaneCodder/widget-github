import type { DailyCount, Week } from "../types";

const DAY_MS = 86_400_000;

export function parseISO(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function formatISO(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Nível de intensidade: >=1→1, >=4→2, >=8→3, >=16→4 (spec §7.2). */
export function levelFor(
  count: number,
  thresholds: number[] = [1, 4, 8, 16],
): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  let lvl = 0;
  for (const t of thresholds) if (count >= t) lvl++;
  return Math.min(4, lvl) as 0 | 1 | 2 | 3 | 4;
}

/**
 * Agrupa dias em semanas (colunas) de 7 posições.
 * Posições fora do intervalo ficam null; dias ausentes dentro do intervalo viram count 0.
 */
export function buildWeeks(days: DailyCount[], startOfWeek: 0 | 1 = 1): Week[] {
  if (days.length === 0) return [];
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map(sorted.map((d) => [d.date, d]));
  const min = parseISO(sorted[0].date);
  const max = parseISO(sorted[sorted.length - 1].date);

  const offset = (new Date(min).getUTCDay() - startOfWeek + 7) % 7;
  const start = min - offset * DAY_MS;

  const weeks: Week[] = [];
  for (let ws = start; ws <= max; ws += 7 * DAY_MS) {
    const week: Week = [];
    for (let i = 0; i < 7; i++) {
      const t = ws + i * DAY_MS;
      if (t < min || t > max) {
        week.push(null);
        continue;
      }
      const iso = formatISO(t);
      week.push(
        byDate.get(iso) ?? { date: iso, count: 0, color: "", level: 0 },
      );
    }
    weeks.push(week);
  }
  return weeks;
}

export function totalCount(days: DailyCount[]): number {
  return days.reduce((s, d) => s + d.count, 0);
}

/** Dados mock determinísticos para 365 dias terminando em `end`. */
export function mockDays(end = new Date(), n = 365): DailyCount[] {
  const endMs = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const out: DailyCount[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = endMs - i * DAY_MS;
    const r = Math.abs(Math.sin(t / DAY_MS) * 10000) % 1;
    const count = r < 0.3 ? 0 : Math.floor(r * r * 20);
    out.push({ date: formatISO(t), count, color: "", level: levelFor(count) });
  }
  return out;
}
