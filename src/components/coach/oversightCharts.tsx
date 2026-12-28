import { bandFloor } from '@/services/rubric';
import { dt } from '@/components/coach/dashboardTheme';

const SANS = "'Public Sans', system-ui, sans-serif";

// ── Line chart with Y-axis + area fill + emphasized last point ──────────────
export function AxisLineChart({
  values,
  min,
  max,
  color = dt.gold,
  labels,
}: {
  values: number[];
  min: number;
  max: number;
  color?: string;
  labels: string[];
}) {
  const W = 640;
  const H = 170;
  const L = 42;
  const R = 14;
  const T = 18;
  const B = 34;
  const n = values.length;
  if (n === 0) return null;
  const px = (i: number) => (n > 1 ? L + (i * (W - L - R)) / (n - 1) : (L + W - R) / 2);
  const py = (v: number) => H - B - ((v - min) / (max - min)) * (H - B - T);
  const pts = values.map((v, i) => [px(i), py(v)] as const);
  const lp = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const ap = `${px(0).toFixed(1)},${H - B} ${lp} ${px(n - 1).toFixed(1)},${H - B}`;
  const ticks = [min, (min + max) / 2, max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto', overflow: 'visible' }} role="img" aria-label="Trend line">
      {ticks.map((tv, i) => (
        <line key={`g${i}`} x1={L} x2={W - R} y1={py(tv)} y2={py(tv)} stroke={dt.gridLine} strokeWidth={1} />
      ))}
      {ticks.map((tv, i) => (
        <text key={`y${i}`} x={L - 9} y={py(tv) + 4} textAnchor="end" fontSize={10} fill={dt.textFaint} fontFamily={SANS}>{Math.round(tv)}</text>
      ))}
      <polygon points={ap} fill={color} fillOpacity={0.09} />
      {n > 1 && <polyline points={lp} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
      {pts.map((p, i) => (
        <circle key={`d${i}`} cx={p[0]} cy={p[1]} r={i === n - 1 ? 5.5 : 4} fill={i === n - 1 ? color : dt.cardBg} stroke={color} strokeWidth={2} />
      ))}
      {labels.map((t, i) => (
        <text key={`t${i}`} x={px(i)} y={H - 12} textAnchor="middle" fontSize={11} fill={dt.textLight} fontFamily={SANS}>{t}</text>
      ))}
      <text x={px(n - 1)} y={py(values[n - 1]) - 12} textAnchor="middle" fontSize={13} fontWeight={700} fill={color} fontFamily={SANS}>{values[n - 1]}</text>
    </svg>
  );
}

const BAND_FILLS = [dt.band1, dt.band2, dt.band3, dt.band4, dt.band5];

export function BandedTrend({ values, labels, bands: served }: { values: number[]; labels: string[]; bands: { min: number }[] }) {
  const W = 640;
  const H = 200;
  const L = 40;
  const R = 14;
  const T = 12;
  const B = 34;
  const n = values.length;
  const min = bandFloor(served, values);
  const max = 100;
  if (n === 0) return null;
  const px = (i: number) => (n > 1 ? L + (i * (W - L - R)) / (n - 1) : (L + W - R) / 2);
  const py = (v: number) => H - B - ((v - min) / (max - min)) * (H - B - T);
  const bands: [number, number, string][] = served.map((b, i) => [
    Math.max(b.min, min),
    i === 0 ? max : Math.max(served[i - 1].min, min),
    BAND_FILLS[i] ?? BAND_FILLS[BAND_FILLS.length - 1],
  ]);
  const ticks = served.map((b) => b.min).filter((m) => m > min).reverse();
  const pts = values.map((v, i) => [px(i), py(v)] as const);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto', overflow: 'visible' }} role="img" aria-label="Session score over time">
      {bands.map((b, i) => (
        <rect key={`b${i}`} x={L} y={py(b[1])} width={W - L - R} height={py(b[0]) - py(b[1])} fill={b[2]} />
      ))}
      {ticks.map((tv, i) => (
        <text key={`y${i}`} x={L - 8} y={py(tv) + 3} textAnchor="end" fontSize={9} fill={dt.textLighter} fontFamily={SANS}>{tv}</text>
      ))}
      {n > 1 && <polyline points={pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke={dt.chartLine} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
      {pts.map((p, i) => (
        <circle key={`d${i}`} cx={p[0]} cy={p[1]} r={i === n - 1 ? 5 : 3.5} fill={i === n - 1 ? dt.textPrimary : dt.cardBg} stroke={dt.textPrimary} strokeWidth={2} />
      ))}
      <text x={pts[n - 1][0]} y={py(values[n - 1]) - 10} textAnchor="end" fontSize={12} fontWeight={700} fill={dt.textPrimary} fontFamily={SANS}>{values[n - 1]}</text>
      {labels.map((t, i) => (
        <text key={`x${i}`} x={px(i)} y={H - 11} textAnchor="middle" fontSize={10} fill={dt.textLight} fontFamily={SANS}>{t}</text>
      ))}
    </svg>
  );
}

export function RadarChart({ vals, avg }: { vals: number[]; avg?: number[] }) {
  const W = 380;
  const H = 330;
  const cx = 190;
  const cy = 160;
  const rad = 112;
  const N = vals.length;
  const ang = (i: number) => ((-90 + i * (360 / N)) * Math.PI) / 180;
  const pt = (v: number, i: number) => [cx + rad * (v / 5) * Math.cos(ang(i)), cy + rad * (v / 5) * Math.sin(ang(i))] as const;
  const polyPoints = (arr: number[]) => arr.map((v, i) => { const q = pt(v, i); return `${q[0].toFixed(1)},${q[1].toFixed(1)}`; }).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto', overflow: 'visible', maxWidth: 380, margin: '0 auto' }} role="img" aria-label={`${N}-dimension radar`}>
      {[1, 2, 3, 4, 5].map((lv, ri) => {
        const p: string[] = [];
        for (let i = 0; i < N; i++) { const q = pt(lv, i); p.push(`${q[0].toFixed(1)},${q[1].toFixed(1)}`); }
        return <polygon key={`r${ri}`} points={p.join(' ')} fill="none" stroke={dt.gridLine} strokeWidth={1} />;
      })}
      {Array.from({ length: N }, (_, i) => { const q = pt(5, i); return <line key={`ax${i}`} x1={cx} y1={cy} x2={q[0]} y2={q[1]} stroke={dt.gridLine} strokeWidth={1} />; })}
      {avg && <polygon points={polyPoints(avg)} fill="none" stroke={dt.textLight} strokeWidth={2} strokeDasharray="5 4" />}
      <polygon points={polyPoints(vals)} fill={dt.brightGold} fillOpacity={0.16} stroke={dt.gold} strokeWidth={2} />
      {Array.from({ length: N }, (_, i) => { const q = pt(5.9, i); return <text key={`t${i}`} x={q[0]} y={q[1] + 3} textAnchor="middle" fontSize={9} fontWeight={700} fill={dt.textLight} fontFamily={SANS}>{`D${i + 1}`}</text>; })}
    </svg>
  );
}

// ── Overlaid leader trajectories across months ──────────────────────────────
export function MultiLineChart({
  series,
  min,
  max,
  labels,
}: {
  series: { name: string; color: string; values: number[] }[];
  min: number;
  max: number;
  labels: string[];
}) {
  const W = 680;
  const H = 210;
  const L = 46;
  const R = 16;
  const T = 18;
  const B = 34;
  const n = labels.length;
  const px = (i: number) => (n > 1 ? L + (i * (W - L - R)) / (n - 1) : (L + W - R) / 2);
  const py = (v: number) => H - B - ((v - min) / (max - min)) * (H - B - T);
  const ticks = [min, (min + max) / 2, max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto', overflow: 'visible' }} role="img" aria-label="Leader trajectories">
      {ticks.map((tv, i) => (
        <line key={`g${i}`} x1={L} x2={W - R} y1={py(tv)} y2={py(tv)} stroke={dt.gridLine} strokeWidth={1} />
      ))}
      {ticks.map((tv, i) => (
        <text key={`y${i}`} x={L - 9} y={py(tv) + 4} textAnchor="end" fontSize={10} fill={dt.textFaint} fontFamily={SANS}>{Math.round(tv)}</text>
      ))}
      {series.map((s, si) => {
        const pts = s.values.map((v, i) => [px(i), py(v)] as const);
        return (
          <g key={`s${si}`}>
            <polyline points={pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {pts.map((p, i) => (
              <circle key={`d${si}-${i}`} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 4.5 : 3} fill={i === pts.length - 1 ? s.color : dt.cardBg} stroke={s.color} strokeWidth={2} />
            ))}
          </g>
        );
      })}
      {labels.map((t, i) => (
        <text key={`t${i}`} x={px(i)} y={H - 12} textAnchor="middle" fontSize={11} fill={dt.textLight} fontFamily={SANS}>{t}</text>
      ))}
    </svg>
  );
}
