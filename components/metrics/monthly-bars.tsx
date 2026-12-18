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

/**
 * A smooth line through the points that never overshoots them (monotone
 * cubic), so the curve doesn't dip below or rise above any month's target.
 */
function smoothPath(pts: [number, number][]) {
  const n = pts.length;
  if (n < 2) return "";
  const dx = pts.slice(1).map((p, i) => p[0] - pts[i][0]);
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / dx[i]);
  const tan = pts.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const a = slope[i - 1], b = slope[i];
    return a * b <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / a + (dx[i] + 2 * dx[i - 1]) / b);
  });
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i][0] + h},${pts[i][1] + tan[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - tan[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

/** Axis labels: $1.5M, $500K, $0. */
const axisMoney = (n: number) => moneyShort(n).replace(/\.?0+M$/, "M");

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
        <Key color={CONTRACTED_COLOR} label="Contracted" />
        <Key color={FORECAST_COLOR} label="Negotiation forecast" />
        <span className="flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden>
            <path d="M0,4 C6,4 12,1 18,1" fill="none" style={{ stroke: TARGET_COLOR }} strokeWidth="2" strokeLinecap="round" />
          </svg>
          Monthly target
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img"
        aria-label={`Contracted revenue and Negotiation forecast by month for ${year}, against each month's target. The table below lists every number.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} style={{ stroke: t === 0 ? "var(--chart-baseline)" : "var(--chart-grid)" }} strokeWidth="1" />
            <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px] tabular-nums">
              {axisMoney(t)}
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
            ...(fc(m) > 0 ? [`Negotiation forecast: ${money(fc(m))}`, `Contracted + forecast: ${money(m.actual + fc(m))}`] : []),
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
              {m.status === "current" && (
                <text x={bandX + BAND / 2} y={Math.min(y(m.actual + fc(m)), y(m.target)) - 8} textAnchor="middle"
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
        {/* The monthly target: one smooth line through every month's target,
            edge to edge, with a ring in the card's colour where it crosses bars */}
        {(() => {
          const pts = months.map((m, i) => [M.left + i * BAND + BAND / 2, y(m.target)] as [number, number]);
          const d = smoothPath([[M.left, pts[0][1]], ...pts, [W - M.right, pts[pts.length - 1][1]]]);
          return (
            <g pointerEvents="none">
              <path d={d} fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-white" />
              <path d={d} fill="none" strokeWidth="2" strokeLinecap="round" style={{ stroke: TARGET_COLOR }} />
            </g>
          );
        })()}
      </svg>

      <details className="mt-2 text-xs text-zinc-600">
        <summary className="cursor-pointer select-none text-zinc-500 hover:text-zinc-800">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-left text-zinc-500">
            <tr>
              <th className="py-1 font-medium">Month</th>
              <th className="py-1 text-right font-medium">Target</th>
              <th className="py-1 text-right font-medium">Contracted</th>
              <th className="py-1 text-right font-medium">Negotiation forecast</th>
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
