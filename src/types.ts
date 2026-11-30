export interface DailyCount {
  date: string; // ISO YYYY-MM-DD (UTC)
  count: number;
  color: string;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionSummary {
  totalContributions: number;
  firstDay: string;
  lastDay: string;
}

export interface Settings {
  refreshIntervalHours: number;
  alwaysOnTop: boolean;
  theme: "light" | "dark" | "system";
  colorScale: "github" | "green" | "blue" | "purple";
  username: string;
  useAuthenticated: boolean;
  startOfWeek: 0 | 1;
}

export interface AuthState {
  accessToken: string | null;
  scope: string[];
  login: string | null;
}

export type Cell = DailyCount | null;
export type Week = Cell[]; // 7 posições (índice 0 = primeiro dia da semana)
