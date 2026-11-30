import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Settings } from "../types";

export const DEFAULT_SETTINGS: Settings = {
  refreshIntervalHours: 6, alwaysOnTop: false, theme: "system", colorScale: "github",
  username: "", useAuthenticated: false, startOfWeek: 1,
};

interface State {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<void>;
  save: (s: Settings) => Promise<void>;
}

export const useSettings = create<State>((set) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    try { set({ settings: await invoke<Settings>("get_settings"), loaded: true }); }
    catch { set({ loaded: true }); }
  },
  save: async (s) => {
    await invoke("save_settings", { settings: s });
    set({ settings: s });
  },
}));
