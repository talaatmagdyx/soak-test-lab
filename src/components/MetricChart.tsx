import type { MetricKey, MetricPoint } from "../types";

interface MetricChartProps {
  points: MetricPoint[];
  metric: MetricKey;
  label: string;
  unit: string;
  color: string;
  threshold?: number;
}

const WIDTH = 720;
const HEIGHT = 220;
const PAD_X = 12;
const PAD_Y = 18;

export function MetricChart({ points, metric, label, unit, color, threshold }: MetricChartProps) {
  const values = points.map((point) => Number(point[metric]));
  const maxValue = Math.max(...values, threshold ?? 0, 1) * 1.12;
  const latest = values.at(-1) ?? 0;
  const path = values
    .map((value, index) => {
      const x = PAD_X + (index / Math.max(1, values.length - 1)) * (WIDTH - PAD_X * 2);
      const y = HEIGHT - PAD_Y - (value / maxValue) * (HEIGHT - PAD_Y * 2);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const areaPath = `${path} L ${WIDTH - PAD_X} ${HEIGHT - PAD_Y} L ${PAD_X} ${HEIGHT - PAD_Y} Z`;
  const thresholdY = threshold
    ? HEIGHT - PAD_Y - (threshold / maxValue) * (HEIGHT - PAD_Y * 2)
    : null;

  return (
    <article className="metric-chart" aria-label={`${label}: ${latest}${unit}`}>
      <header>
        <div>
          <span className="chart-kicker">{label}</span>
          <strong>{latest.toLocaleString(undefined, { maximumFractionDigits: 1 })}{unit}</strong>
        </div>
        <span className="live-dot"><i /> live</span>
      </header>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${label} over simulated time`}>
        <defs>
          <linearGradient id={`fill-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((position) => (
          <line
            key={position}
            x1={PAD_X}
            x2={WIDTH - PAD_X}
            y1={HEIGHT * position}
            y2={HEIGHT * position}
            className="grid-line"
          />
        ))}
        {thresholdY !== null && (
          <g>
            <line x1={PAD_X} x2={WIDTH - PAD_X} y1={thresholdY} y2={thresholdY} className="threshold-line" />
            <text x={WIDTH - PAD_X} y={thresholdY - 7} textAnchor="end" className="threshold-label">limit</text>
          </g>
        )}
        {values.length > 1 && <path d={areaPath} fill={`url(#fill-${metric})`} />}
        {values.length > 1 && <path d={path} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
        {values.length > 0 && (() => {
          const x = PAD_X + ((values.length - 1) / 120) * (WIDTH - PAD_X * 2);
          const y = HEIGHT - PAD_Y - (latest / maxValue) * (HEIGHT - PAD_Y * 2);
          return <circle cx={x} cy={y} r="6" fill={color} stroke="#07110f" strokeWidth="3" />;
        })()}
      </svg>
      <footer>
        <span>0h</span>
        <span>{points.at(-1)?.hour ?? 0}h elapsed</span>
      </footer>
    </article>
  );
}
