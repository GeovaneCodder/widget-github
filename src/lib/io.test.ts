import { describe, expect, it } from "vitest";
import { parseCSV, parseJSON, parseImport, toCSV, USERNAME_RE } from "./io";

describe("io", () => {
  const days = [
    { date: "2026-03-01", count: 4, color: "", level: 2 as const },
    { date: "2026-03-02", count: 0, color: "", level: 0 as const },
  ];
  it("CSV faz roundtrip", () => {
    expect(parseCSV(toCSV(days)).map((d) => [d.date, d.count, d.level])).toEqual([
      ["2026-03-01", 4, 2], ["2026-03-02", 0, 0],
    ]);
  });
  it("ignora linhas inválidas", () => {
    expect(parseCSV("date,count\n2026-13-45,1\nfoo,2\n2026-03-01,-1\n2026-03-03,2")).toHaveLength(1);
  });
  it("JSON valida formato", () => {
    expect(parseJSON('[{"date":"2026-03-01","count":9}]')[0].level).toBe(3);
    expect(() => parseJSON("{}")).toThrow();
    expect(parseImport("2026-03-01,1", "a.csv")).toHaveLength(1);
  });
  it("valida username", () => {
    expect(USERNAME_RE.test("torvalds")).toBe(true);
    expect(USERNAME_RE.test("bad user")).toBe(false);
    expect(USERNAME_RE.test("a".repeat(40))).toBe(false);
  });
});
