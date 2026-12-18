// A speedometer dial: a grey track, the target window in the brand chart
// colour, and a needle at the current value. The value and where it sits
// against the window are also written out in words, so the colour is never
// the only way to read it.

const CX = 100;
const CY = 96;
const R = 78;
const STROKE = 12;

/** A point on the arc: 0 = left end of the dial, 1 = right end. */
function point(t: number, r = R) {
  const a = Math.PI * (1 - t);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const;
}

function arc(t0: number, t1: number) {
  const [x0, y0] = point(t0);
  const [x1, y1] = point(t1);
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
}

export function Gauge({
  value, min, max, low, high, format, unit, label,
}: {
  value: number | null;
  min: number;
  max: number;
  /** The target window. */
  low: number;
  high: number;
  /** How tick labels and the value are written, e.g. 40 → "40%". */
  format: (n: number) => string;
  /** Drawn small after the big value, e.g. "%" or "days". */
  unit: string;
  /** For screen readers: what the dial measures. */
  label: string;
}) {
  const t = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min)));
  const where =
    value === null ? null : value < low ? "below" : value > high ? "above" : "within";
  const [nx, ny] = value === null ? [CX, CY] : point(t(value), R - 20);

  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 -14 200 126" className="w-full max-w-[15rem]" role="img"
        aria-label={`${label}: ${value === null ? "no data yet" : format(value)}. Target ${format(low)} to ${format(high)}.`}>
        <path d={arc(0, 1)} fill="none" strokeWidth={STROKE} strokeLinecap="round" className="stroke-zinc-200" />
        <path d={arc(t(low), t(high))} fill="none" strokeWidth={STROKE} style={{ stroke: "var(--chart-1)" }} />
        {/* Ticks at the window's edges, labelled outside the dial */}
        {[low, high].map((v) => {
          const [x0, y0] = point(t(v), R - STROKE / 2 - 3);
          const [x1, y1] = point(t(v), R + STROKE / 2 + 3);
          const [lx, ly] = point(t(v), R + STROKE / 2 + 11);
          return (
            <g key={v}>
              <line x1={x0} y1={y0} x2={x1} y2={y1} strokeWidth="2" className="stroke-zinc-900" />
              <text x={lx} y={ly} dy="0.32em" textAnchor={t(v) < 0.45 ? "end" : t(v) > 0.55 ? "start" : "middle"}
                className="fill-zinc-600 text-[10px] tabular-nums">{format(v)}</text>
            </g>
          );
        })}
        <text x={point(0)[0]} y={CY + 14} textAnchor="middle" className="fill-zinc-400 text-[9px] tabular-nums">{format(min)}</text>
        <text x={point(1)[0]} y={CY + 14} textAnchor="middle" className="fill-zinc-400 text-[9px] tabular-nums">{format(max)}</text>
        {value !== null && (
          <>
            <line x1={CX} y1={CY} x2={nx} y2={ny} strokeWidth="3" strokeLinecap="round" className="stroke-zinc-900" />
            <circle cx={CX} cy={CY} r="6" className="fill-zinc-900" />
          </>
        )}
      </svg>
      <figcaption className="-mt-1 text-center">
        <span className="text-4xl font-semibold tracking-tight tabular-nums text-zinc-900">
          {value === null ? "–" : Math.round(value)}
        </span>
        {value !== null && <span className="ml-0.5 text-lg font-medium text-zinc-500">{unit}</span>}
        <span className="block text-xs text-zinc-500">
          {where === null
            ? "No deals to measure yet"
            : `${where === "within" ? "In" : where === "above" ? "Above" : "Below"} the ${format(low)}–${format(high)} target`}
        </span>
      </figcaption>
    </figure>
  );
}
