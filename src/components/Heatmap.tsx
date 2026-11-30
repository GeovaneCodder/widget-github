import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { DailyCount, Settings } from "../types";
import { buildWeeks, parseISO } from "../lib/heatmap";
import { colorFor } from "../lib/colors";

const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LEFT = 28;
const TOP = 16;

interface Props {
  days: DailyCount[];
  startOfWeek: Settings["startOfWeek"];
  colorScale: Settings["colorScale"];
  mode: "light" | "dark";
}

const DAY_LABELS_SUN = ["", "Seg", "", "Qua", "", "Sex", ""];
const DAY_LABELS_MON = ["Seg", "", "Qua", "", "Sex", "", ""];

export function tooltipText(d: DailyCount): string {
  const when = format(new Date(parseISO(d.date) + 12 * 3600_000), "d 'de' MMM 'de' yyyy", { locale: ptBR });
  const n = d.count;
  return `${n} ${n === 1 ? "contribuição" : "contribuições"} em ${when.replace(".", "")}`;
}

export function Heatmap({ days, startOfWeek, colorScale, mode }: Props) {
  const weeks = useMemo(() => buildWeeks(days, startOfWeek), [days, startOfWeek]);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const labels = startOfWeek === 1 ? DAY_LABELS_MON : DAY_LABELS_SUN;
  const width = LEFT + weeks.length * STEP;
  const height = TOP + 7 * STEP + 22;
  const fg = mode === "dark" ? "#8b949e" : "#57606a";

  const months: { x: number; label: string }[] = [];
  let lastMonth = -1;
  weeks.forEach((w, i) => {
    const first = w.find(Boolean);
    if (!first) return;
    const m = new Date(parseISO(first.date)).getUTCMonth();
    if (m !== lastMonth) {
      lastMonth = m;
      if (i < weeks.length - 2 || months.length === 0)
        months.push({ x: LEFT + i * STEP, label: format(new Date(parseISO(first.date) + 12 * 3600_000), "MMM", { locale: ptBR }).replace(".", "") });
    }
  });

  return (
    <div className="relative w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Gráfico de contribuições do GitHub">
        {months.map((m) => (
          <text key={m.x} x={m.x} y={10} fontSize={10} fill={fg}>{m.label}</text>
        ))}
        {labels.map((l, i) => l && (
          <text key={i} x={0} y={TOP + i * STEP + CELL - 1} fontSize={9} fill={fg}>{l}</text>
        ))}
        {weeks.map((w, wi) =>
          w.map((c, di) => {
            if (!c) return null;
            const fill = colorFor(c.level, colorScale, mode);
            const text = tooltipText(c);
            return (
              <rect
                key={c.date}
                x={LEFT + wi * STEP}
                y={TOP + di * STEP}
                width={CELL}
                height={CELL}
                rx={2}
                fill={fill}
                tabIndex={0}
                aria-label={text}
                onMouseEnter={() => setTip({ x: LEFT + wi * STEP, y: TOP + di * STEP, text })}
                onFocus={() => setTip({ x: LEFT + wi * STEP, y: TOP + di * STEP, text })}
                onMouseLeave={() => setTip(null)}
                onBlur={() => setTip(null)}
              />
            );
          }),
        )}
        <text x={width - 5 * STEP - 34} y={height - 4} fontSize={10} fill={fg} textAnchor="end">Menos</text>
        {[0, 1, 2, 3, 4].map((l) => (
          <rect key={l} x={width - 5 * STEP - 30 + l * STEP} y={height - 13} width={CELL} height={CELL} rx={2} fill={colorFor(l, colorScale, mode)} />
        ))}
        <text x={width - 26} y={height - 4} fontSize={10} fill={fg}>Mais</text>
      </svg>
      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded bg-gray-900 px-2 py-1 text-[11px] text-white shadow"
          style={{ left: `${(tip.x / width) * 100}%`, top: `${(tip.y / height) * 100}%`, transform: "translate(-20%, -130%)" }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
