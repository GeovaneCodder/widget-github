import { describe, expect, it } from "vitest";
import { buildWeeks, levelFor, mockDays, totalCount } from "./heatmap";
import { colorFor } from "./colors";

describe("levelFor", () => {
  it("segue os thresholds do spec §7.2", () => {
    expect(levelFor(0)).toBe(0);
    expect(levelFor(1)).toBe(1);
    expect(levelFor(3)).toBe(1);
    expect(levelFor(4)).toBe(2);
    expect(levelFor(8)).toBe(3);
    expect(levelFor(16)).toBe(4);
    expect(levelFor(500)).toBe(4);
  });
});

describe("buildWeeks", () => {
  it("retorna vazio sem dados", () => {
    expect(buildWeeks([])).toEqual([]);
  });

  it("365 dias ocupam 53 colunas de 7 e preservam todos os dias", () => {
    const days = mockDays(new Date("2026-03-12T12:00:00Z"));
    const weeks = buildWeeks(days, 0);
    expect(weeks.length).toBeGreaterThanOrEqual(53);
    expect(weeks.length).toBeLessThanOrEqual(54);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean).length).toBe(365);
  });

  it("alinha a primeira coluna ao início da semana", () => {
    // 2026-03-11 é quarta
    const d = [{ date: "2026-03-11", count: 2, color: "", level: 1 as const }];
    const sun = buildWeeks(d, 0)[0];
    expect(sun[3]?.date).toBe("2026-03-11");
    const mon = buildWeeks(d, 1)[0];
    expect(mon[2]?.date).toBe("2026-03-11");
  });

  it("preenche dias ausentes com 0", () => {
    const d = [
      { date: "2026-03-09", count: 1, color: "", level: 1 as const },
      { date: "2026-03-11", count: 5, color: "", level: 2 as const },
    ];
    const w = buildWeeks(d, 1)[0];
    expect(w[1]?.count).toBe(0);
    expect(totalCount(d)).toBe(6);
  });
});

describe("colorFor", () => {
  it("usa cores oficiais do GitHub", () => {
    expect(colorFor(0, "github", "light")).toBe("#ebedf0");
    expect(colorFor(4, "github", "light")).toBe("#216e39");
  });
});
