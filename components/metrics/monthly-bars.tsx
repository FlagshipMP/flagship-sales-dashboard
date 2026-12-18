import { money, moneyShort } from "@/lib/format";
import type { PacingMonth } from "@/lib/rules/pacing";

// Colors: categorical slots 1 and 2 of the validated chart palette. Text never
// uses them; the table view below the chart carries every number.
// Brand chart colours, set per day/night mode in globals.css.
const CONTRACTED_COLOR = "var(--chart-1)";
const FORECAST_COLOR = "var(--chart-2)";
const TARGET_COLOR = "var(--chart-target)";

const W = 720;
const H = 240;
const M = { left: 52, right: 8, top: 18, bottom: 26 };
const PLOT_W = W - M.left - M.right;
const PLOT_H = H - M.top - M.bottom;
const BAND = PLOT_W / 12;
const BAR_W = Math.min(24, BAND * 0.5);
const GAP = 2;

function niceStep(max: number) {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
}

/** A bar with a 4px rounded top and a square bottom on the baseline. */
function barPath(x: number, y: number, w: number, h: number, round: boolean) {
  if (h <= 0) return "";
  const r = round ? Math.min(4, h, w / 2) : 0;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function MonthlyBars({ months, forecast, year }: { months: PacingMonth[]; forecast: Record<string, number>; year: number }) {
  const fc = (m: PacingMonth) => forecast[m.key] ?? 0;
  const max = Math.max(1, ...months.map((m) => Math.max(m.target, m.actual + fc(m))));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const y = (v: number) => M.top + PLOT_H - (v / top) * PLOT_H;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  return (
    <figure>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
        <Key color={CONTRACTED_COLOR} label="Contracted revenue" />
        <Key color={FORECAST_COLOR} label="Weighted forecast" />
        <span className="flex items-center gap-1.5">
          <svg width="18" height="4" aria-hidden>
            <line x1="0" y1="2" x2="18" y2="2" style={{ stroke: TARGET_COLOR }} strokeWidth="1.5" strokeDasharray="6 4" />
          </svg>
          Monthly target
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img"
        aria-label={`Contracted revenue and weighted forecast by month for ${year}, against each month's target. The table below lists every number.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} style={{ stroke: t === 0 ? "var(--chart-baseline)" : "var(--chart-grid)" }} strokeWidth="1" />
            <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px] tabular-nums">
              {moneyShort(t)}
            </text>
          </g>
        ))}

        {months.map((m, i) => {
          const bandX = M.left + i * BAND;
          const x = bandX + (BAND - BAR_W) / 2;
          const segments = [
            { value: m.actual, color: CONTRACTED_COLOR },
            { value: fc(m), color: FORECAST_COLOR },
          ];
          const drawn = segments.filter((s) => s.value > 0);
          let base = 0;
          const tip = [
            `${m.label} ${year}${m.status === "current" ? " (so far)" : m.status === "future" ? " (ahead)" : ""}`,
            `Contracted: ${money(m.actual)}`,
            ...(fc(m) > 0 ? [`Weighted forecast: ${money(fc(m))}`, `Contracted + forecast: ${money(m.actual + fc(m))}`] : []),
            `Target: ${money(m.target)}`,
          ].join("\n");

          return (
            <g key={m.key}>
              {drawn.map((s, j) => {
                const y0 = y(base + s.value);
                const h = y(base) - y0 - (j > 0 ? GAP : 0);
                base += s.value;
                return <path key={j} d={barPath(x, y0, BAR_W, h, j === drawn.length - 1)} style={{ fill: s.color }} />;
              })}
              <line x1={bandX + 6} x2={bandX + BAND - 6} y1={y(m.target)} y2={y(m.target)}
                style={{ stroke: TARGET_COLOR }} strokeWidth="1.5" strokeDasharray="6 4" />
              {m.status === "current" && (
                <text x={bandX + BAND / 2} y={y(m.actual + fc(m)) - 6} textAnchor="middle"
                  className="fill-zinc-900 text-[11px] font-medium tabular-nums">
                  {moneyShort(m.actual + fc(m))}
                </text>
              )}
              <text x={bandX + BAND / 2} y={H - 8} textAnchor="middle"
                className={m.status === "current" ? "fill-zinc-900 text-[11px] font-semibold" : "fill-zinc-500 text-[11px]"}>
                {m.label}
              </text>
              {/* Hover target: the whole month column, wider than the bar */}
              <rect x={bandX} y={M.top} width={BAND} height={PLOT_H} fill="transparent">
                <title>{tip}</title>
              </rect>
            </g>
          );
        })}
      </svg>

      <details className="mt-2 text-xs text-zinc-600">
        <summary className="cursor-pointer select-none text-zinc-500 hover:text-zinc-800">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-left text-zinc-500">
            <tr>
              <th className="py-1 font-medium">Month</th>
              <th className="py-1 text-right font-medium">Target</th>
              <th className="py-1 text-right font-medium">Contracted</th>
              <th className="py-1 text-right font-medium">Weighted forecast</th>
              <th className="py-1 text-right font-medium">Contracted + forecast</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.key} className="border-t border-zinc-100">
                <td className="py-1">
                  {m.label}
                  {m.status === "closed" ? " · closed" : m.status === "current" ? " · this month" : ""}
                  {m.changedSinceClose !== null && (
                    <span className="block text-amber-700">Deals changed after this month closed: now {money(m.changedSinceClose)}</span>
                  )}
                </td>
                <td className="py-1 text-right">{money(m.target)}</td>
                <td className="py-1 text-right">{m.status === "future" && m.actual === 0 ? "–" : money(m.actual)}</td>
                <td className="py-1 text-right">{fc(m) > 0 ? money(fc(m)) : "–"}</td>
                <td className="py-1 text-right">{money(m.actual + fc(m))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} aria-hidden />
      {label}
    </span>
  );
}
