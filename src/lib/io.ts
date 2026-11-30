import type { DailyCount } from "../types";
import { levelFor } from "./heatmap";

export const USERNAME_RE = /^[a-zA-Z0-9-]{1,39}$/;

export function toCSV(days: DailyCount[]): string {
  return ["date,count,level", ...days.map((d) => `${d.date},${d.count},${d.level}`)].join("\n") + "\n";
}

export function toJSON(days: DailyCount[]): string {
  return JSON.stringify(days, null, 2);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function clean(date: unknown, count: unknown): DailyCount | null {
  const n = Number(count);
  if (typeof date !== "string" || !ISO.test(date) || !Number.isInteger(n) || n < 0) return null;
  if (Number.isNaN(Date.parse(date))) return null;
  return { date, count: n, color: "", level: levelFor(n) };
}

export function parseCSV(text: string): DailyCount[] {
  const out: DailyCount[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [date, count] = line.split(",").map((s) => s.trim());
    const d = clean(date, count);
    if (d) out.push(d);
  }
  return out;
}

export function parseJSON(text: string): DailyCount[] {
  const v = JSON.parse(text);
  if (!Array.isArray(v)) throw new Error("JSON deve ser uma lista");
  return v.map((x) => clean(x?.date, x?.count)).filter((d): d is DailyCount => d !== null);
}

export function parseImport(text: string, name: string): DailyCount[] {
  return name.toLowerCase().endsWith(".json") ? parseJSON(text) : parseCSV(text);
}
