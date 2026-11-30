import type { Settings } from "../types";

type Scale = Settings["colorScale"];
type Mode = "light" | "dark";

const PALETTES: Record<Scale, Record<Mode, string[]>> = {
  github: {
    light: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
    dark: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
  green: {
    light: ["#ebedf0", "#c6e48b", "#7bc96f", "#239a3b", "#196127"],
    dark: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
  blue: {
    light: ["#ebedf0", "#9ecbff", "#58a6ff", "#1f6feb", "#0a3069"],
    dark: ["#161b22", "#0c2d6b", "#1158c7", "#388bfd", "#79c0ff"],
  },
  purple: {
    light: ["#ebedf0", "#d8b9ff", "#a371f7", "#8250df", "#512a97"],
    dark: ["#161b22", "#3b2e5a", "#6e40c9", "#8957e5", "#d2a8ff"],
  },
};

export function colorFor(level: number, scale: Scale, mode: Mode): string {
  const p = PALETTES[scale][mode];
  return p[Math.max(0, Math.min(4, level))];
}

export function resolveMode(theme: Settings["theme"]): Mode {
  if (theme !== "system") return theme;
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}
