import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Heatmap } from "../components/Heatmap";
import { Summary } from "../components/Summary";
import { TitleBar } from "../components/TitleBar";
import { SettingsPanel } from "../components/SettingsPanel";
import { totalCount } from "../lib/heatmap";
import { resolveMode } from "../lib/colors";
import { useSettings } from "../stores/useSettings";
import { useContributions } from "../stores/useContributions";

export default function Main() {
  const { settings, load } = useSettings();
  const { days, loading, error, init, refresh } = useContributions();
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    load().then(() => init()).then(() => refresh(false));
    const un = listen("open-settings", () => setShowSettings(true)).catch(() => null);
    return () => { un.then((f) => f?.()); };
  }, [load, init, refresh]);

  const mode = resolveMode(settings.theme);
  return (
    <div className={`${mode === "dark" ? "dark bg-[#0d1117] text-gray-200" : "bg-white text-gray-800"} relative flex h-full flex-col rounded-xl border border-gray-300/40 p-3`}>
      <TitleBar title="GitHub Contributions" loading={loading} onRefresh={() => refresh(true)} onSettings={() => setShowSettings(true)} />
      <Summary total={totalCount(days)} username={settings.username} error={error} />
      <Heatmap days={days} startOfWeek={settings.startOfWeek} colorScale={settings.colorScale} mode={mode} />
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
    </div>
  );
}
