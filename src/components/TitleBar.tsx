import { getCurrentWindow } from "@tauri-apps/api/window";

interface Props { title: string; loading: boolean; onRefresh: () => void; onSettings: () => void; }

const btn = "rounded px-1.5 py-0.5 text-sm hover:bg-gray-500/20 focus:outline focus:outline-2 focus:outline-blue-500";

export function TitleBar({ title, loading, onRefresh, onSettings }: Props) {
  const hide = () => getCurrentWindow().hide().catch(() => {});
  const min = () => getCurrentWindow().minimize().catch(() => {});
  return (
    <div data-tauri-drag-region className="mb-1 flex select-none items-center justify-between">
      <span data-tauri-drag-region className="truncate font-semibold">{title}</span>
      <div className="flex gap-0.5">
        <button className={btn} aria-label="Atualizar" title="Atualizar" onClick={onRefresh} disabled={loading}>{loading ? "…" : "⟳"}</button>
        <button className={btn} aria-label="Configurações" title="Configurações" onClick={onSettings}>⚙</button>
        <button className={btn} aria-label="Minimizar" title="Minimizar" onClick={min}>–</button>
        <button className={btn} aria-label="Fechar para a bandeja" title="Fechar para a bandeja" onClick={hide}>✕</button>
      </div>
    </div>
  );
}
