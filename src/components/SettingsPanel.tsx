import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import type { Settings } from "../types";
import { USERNAME_RE, parseImport, toCSV, toJSON } from "../lib/io";
import { useSettings } from "../stores/useSettings";
import { useContributions } from "../stores/useContributions";

const field = "w-full rounded border border-gray-400/50 bg-transparent px-1.5 py-0.5";

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { settings, save: saveSettings } = useSettings();
  const { days, setDays, refresh } = useContributions();
  const [s, setS] = useState<Settings>(settings);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [autostart, setAutostart] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    invoke<{ authenticated: boolean }>("auth_status").then((a) => setAuthed(a.authenticated)).catch(() => {});
    isEnabled().then(setAutostart).catch(() => {});
  }, []);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));
  const fail = (e: unknown) => setMsg(String(e));

  async function apply() {
    try {
      if (s.username && !USERNAME_RE.test(s.username)) throw "Username inválido";
      if (token) { await invoke("save_pat", { token }); setToken(""); setAuthed(true); }
      await saveSettings(s);
      try { await (autostart ? enable() : disable()); } catch { /* indisponível */ }
      await refresh(false);
      onClose();
    } catch (e) { fail(e); }
  }

  async function logout() { try { await invoke("logout"); setAuthed(false); set("useAuthenticated", false); } catch (e) { fail(e); } }

  async function doExport(kind: "csv" | "json") {
    try {
      const path = await save({ defaultPath: `contributions.${kind}`, filters: [{ name: kind.toUpperCase(), extensions: [kind] }] });
      if (path) await invoke("write_export", { path, contents: kind === "csv" ? toCSV(days) : toJSON(days) });
    } catch (e) { fail(e); }
  }

  async function doImport() {
    try {
      const path = await open({ multiple: false, filters: [{ name: "CSV/JSON", extensions: ["csv", "json"] }] });
      if (typeof path !== "string") return;
      const parsed = parseImport(await invoke<string>("read_import", { path }), path);
      if (!parsed.length) throw "Nenhum dado válido encontrado";
      await invoke("save_counts", { days: parsed });
      setDays(await invoke("get_counts"));
      setMsg(`${parsed.length} dias importados`);
    } catch (e) { fail(e); }
  }

  return (
    <div role="dialog" aria-label="Configurações" className="absolute inset-0 z-20 overflow-auto rounded-xl bg-white/95 p-3 text-xs text-gray-800 dark:bg-[#0d1117]/95 dark:text-gray-200">
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        <label>Username<input className={field} value={s.username} onChange={(e) => set("username", e.target.value)} /></label>
        <label>Token (PAT, read:user)
          <span className="flex gap-1">
            <input className={field} type={showToken ? "text" : "password"} value={token} placeholder={authed ? "•••• salvo no chaveiro" : ""} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
            <button type="button" aria-label="Mostrar/ocultar token" onClick={() => setShowToken((v) => !v)}>👁</button>
          </span>
        </label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={s.useAuthenticated} onChange={(e) => set("useAuthenticated", e.target.checked)} />Usar conta autenticada</label>
        <label>Tema<select className={field} value={s.theme} onChange={(e) => set("theme", e.target.value as Settings["theme"])}><option value="system">Sistema</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>
        <label>Escala de cor<select className={field} value={s.colorScale} onChange={(e) => set("colorScale", e.target.value as Settings["colorScale"])}><option value="github">GitHub</option><option value="green">Verde</option><option value="blue">Azul</option><option value="purple">Roxo</option></select></label>
        <label>Atualizar a cada (h)<input className={field} type="number" min={1} max={168} value={s.refreshIntervalHours} onChange={(e) => set("refreshIntervalHours", Number(e.target.value))} /></label>
        <label>Início da semana<select className={field} value={s.startOfWeek} onChange={(e) => set("startOfWeek", Number(e.target.value) as 0 | 1)}><option value={1}>Segunda</option><option value={0}>Domingo</option></select></label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={s.alwaysOnTop} onChange={(e) => set("alwaysOnTop", e.target.checked)} />Sempre no topo</label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={autostart} onChange={(e) => setAutostart(e.target.checked)} />Iniciar com o sistema</label>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button onClick={apply} className="rounded bg-green-600 px-2 py-0.5 text-white">Salvar</button>
        <button onClick={onClose}>Cancelar</button>
        <button onClick={() => doExport("csv")}>Exportar CSV</button>
        <button onClick={() => doExport("json")}>Exportar JSON</button>
        <button onClick={doImport}>Importar</button>
        {authed && <button onClick={logout}>Sair da conta</button>}
        {msg && <span role="status">{msg}</span>}
      </div>
    </div>
  );
}
