import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { DailyCount } from "../types";
import { mockDays } from "../lib/heatmap";

const inTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

interface State {
  days: DailyCount[];
  loading: boolean;
  error: string | null;
  init: () => Promise<void>;
  refresh: (force?: boolean) => Promise<void>;
  setDays: (d: DailyCount[]) => void;
}

export const useContributions = create<State>((set, get) => ({
  days: [],
  loading: false,
  error: null,
  setDays: (days) => set({ days }),
  init: async () => {
    if (!inTauri()) { set({ days: mockDays() }); return; } // preview no navegador
    set({ days: await invoke<DailyCount[]>("get_counts") });
    await listen<DailyCount[]>("contributions:updated", (e) => set({ days: e.payload, error: null }));
  },
  refresh: async (force = true) => {
    if (!inTauri() || get().loading) return;
    set({ loading: true, error: null });
    try { set({ days: await invoke<DailyCount[]>("refresh_contributions", { force }) }); }
    catch (e) { set({ error: String(e) }); }
    finally { set({ loading: false }); }
  },
}));
