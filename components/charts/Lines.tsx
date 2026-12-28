'use client';
import { bisector, extent } from 'd3-array';
import { scaleLinear, scaleLog, scaleUtc } from 'd3-scale';
import { area, line } from 'd3-shape';
import { useMemo, useState } from 'react';
import { format, longDate, monthYear, type ValueUnit } from '@/lib/format';
import { Choices, Legend, spread, stepKeys, Tooltip, type Reading } from './parts';
import { COLORS } from './theme';
import { useWidth } from './useWidth';

export type LineData = { id: string; label: string; color: string; dashed?: boolean; points: [date: string, value: number][] };
type Pt = { t: number; d: string; v: number };
const YEAR = 365.25 * 86_400_000;
const RANGES = [1, 3, 5, 10];
const at = bisector((p: Pt) => p.t).center;

export function Lines({ series, unit, label, height = 300, ranges, initialYears, allowLog, initialScale = 'linear', rebase, zero, filled, monthly }: {
  series: LineData[]; unit: ValueUnit; label: string; height?: number;
  ranges?: boolean; initialYears?: number; allowLog?: boolean; initialScale?: 'linear' | 'log';
  /** Restart every line at 100 from the left edge of the view. */
  rebase?: boolean;
  zero?: boolean; filled?: boolean; monthly?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const data = useMemo(() => series.map((s) => ({ ...s, points: s.points.map(([d, v]): Pt => ({ t: Date.parse(d), d, v })) })), [series]);
  const [first, last] = extent(data.flatMap((s) => [s.points[0]!.t, s.points.at(-1)!.t])) as [number, number];
  const startFor = (y: number | null) => (y ? Math.max(first, last - y * YEAR) : first);
  const [view, setView] = useState<[number, number]>([startFor(initialYears ?? null), last]);
  const [scale, setScale] = useState(initialScale);
  const [cursor, setCursor] = useState<number | null>(null);

  const shown = data.map((s) => {
    // A day's grace keeps the point exactly N years back in view.
    const inView = s.points.filter((p) => p.t >= view[0] - 86_400_000 && p.t <= view[1]);
    const base = inView[0]?.v ?? 1;
    return { ...s, points: rebase ? inView.map((p) => ({ ...p, v: (p.v / base) * 100 })) : inView };
  }).filter((s) => s.points.length);
  const values = shown.flatMap((s) => s.points.map((p) => p.v));
  const canLog = values.every((v) => v > 0);
  const isLog = scale === 'log' && canLog;

  const roomy = width >= 560, named = series.length > 1 && roomy;
  const m = { top: 12, right: named ? 132 : 20, bottom: 26, left: 56 };
  const x = scaleUtc().domain(view).range([m.left, width - m.right]);
  const [lo, hi] = extent(values) as [number, number];
  const y = (isLog ? scaleLog().domain([lo, hi]).nice()
    : scaleLinear().domain([zero ? Math.min(0, lo) : lo, zero ? Math.max(0, hi) : hi]).nice(5)).range([height - m.bottom, m.top]);
  const ticks = isLog ? y.ticks().filter((t) => Number.isInteger(Math.log10(t) + 1e-9) || Math.abs(Math.log10(t) - Math.round(Math.log10(t))) < 1e-6) : y.ticks(5);
  const yTicks = ticks.length >= 2 ? ticks : y.ticks(4);
  const path = line<Pt>().x((p) => x(p.t)).y((p) => y(p.v));
  const under = area<Pt>().x((p) => x(p.t)).y0(y(Math.max(y.domain()[0]!, 0))).y1((p) => y(p.v));

  const lead = shown.reduce((a, s) => (s.points.length > a.points.length ? s : a), shown[0]!);
  const index = cursor === null ? null : Math.min(cursor, lead.points.length - 1);
  const here = index === null ? null : lead.points[index]!;
  const reading: Reading | null = here && {
    title: (monthly ? monthYear : longDate)(here.d),
    items: shown.map((s) => ({ label: s.label, color: s.color, value: format(unit, s.points[at(s.points, here.t)]!.v) })),
  };
  const labelY = spread(shown.map((s) => y(s.points.at(-1)!.v)), 17, m.top + 4, height - m.bottom);
  const years = RANGES.find((r) => view[1] === last && Math.abs(view[0] - startFor(r)) < 1 && startFor(r) > first) ?? null;
  const span = last - first, step = 86_400_000 * 30;
  const strip = scaleUtc().domain([first, last]).range([0, width]);
  const stripY = (isLog ? scaleLog() : scaleLinear()).domain(extent(data[0]!.points.map((p) => p.v).filter((v) => !isLog || v > 0)) as [number, number]).range([32, 4]);

  return (
    <div className="chart" ref={ref}>
      <div className="controls">
        {ranges && (
          <Choices label="Time range" value={years ?? (view[0] === first && view[1] === last ? 0 : null)}
            onChange={(r) => { setView([startFor(r || null), last]); setCursor(null); }}
            options={[...RANGES.filter((r) => r * YEAR < span).map((r) => ({ value: r, label: r === 1 ? '1 year' : `${r} years` })), { value: 0, label: 'All' }]} />
        )}
        {allowLog && (
          <Choices label="Scale" value={isLog ? 'log' : 'linear'} onChange={setScale}
            options={[{ value: 'linear' as const, label: 'Linear' }, { value: 'log' as const, label: 'Log', disabled: canLog ? undefined : 'Not possible with values at or below zero' }]} />
        )}
      </div>
      {series.length > 1 && !named && <Legend keys={series} />}
      <svg data-chart viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${label}. Use the arrow keys to read values.`} tabIndex={0}
        onFocus={() => setCursor((c) => c ?? lead.points.length - 1)} onBlur={() => setCursor(null)}
        onKeyDown={stepKeys(lead.points.length, index, setCursor)}
        onPointerMove={(e) => setCursor(at(lead.points, x.invert(e.clientX - e.currentTarget.getBoundingClientRect().left).getTime()))}
        onPointerLeave={() => setCursor(null)}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'zero' : 'grid'} />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{format(unit, t, true)}</text>
          </g>
        ))}
        {x.ticks(roomy ? 7 : 4).map((t) => (
          <text key={+t} x={x(t)} y={height - 6} textAnchor="middle">{x.tickFormat()(t)}</text>
        ))}
        {shown.map((s) => (
          <g key={s.id}>
            {filled && <path d={under(s.points)!} fill={s.color} opacity="0.12" />}
            <path data-line={s.id} d={path(s.points)!} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round"
              strokeDasharray={s.dashed ? '5 4' : undefined} />
          </g>
        ))}
        {named && shown.map((s, i) => (
          <g key={s.id}>
            <circle cx={width - m.right + 9} cy={labelY[i]} r="4" fill={s.color} />
            <text className="name" x={width - m.right + 18} y={labelY[i]} dy="0.32em">{s.label}</text>
          </g>
        ))}
        {here && (
          <g pointerEvents="none">
            <line x1={x(here.t)} x2={x(here.t)} y1={m.top} y2={height - m.bottom} stroke={COLORS.quiet} />
            {shown.map((s) => { const p = s.points[at(s.points, here.t)]!; return <circle key={s.id} cx={x(p.t)} cy={y(p.v)} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />; })}
          </g>
        )}
      </svg>
      <Tooltip reading={reading} x={here ? x(here.t) : 0} width={width} />
      {ranges && (
        <div className="strip">
          <svg viewBox={`0 0 ${width} 36`} preserveAspectRatio="none" aria-hidden="true">
            <path d={line<Pt>().x((p) => strip(p.t)).y((p) => stripY(p.v))(data[0]!.points.filter((p) => !isLog || p.v > 0))!} fill="none" stroke={COLORS.rest} strokeWidth="1.5" />
            <rect x={strip(view[0])} width={Math.max(0, strip(view[1]) - strip(view[0]))} height={36} className="window" />
          </svg>
          <input type="range" aria-label="Start of view" min={first} max={last} step={86_400_000} value={view[0]}
            aria-valuetext={longDate(new Date(view[0]).toISOString())}
            onChange={(e) => setView([Math.min(Number(e.target.value), view[1] - step), view[1]])} />
          <input type="range" aria-label="End of view" min={first} max={last} step={86_400_000} value={view[1]}
            aria-valuetext={longDate(new Date(view[1]).toISOString())}
            onChange={(e) => setView([view[0], Math.max(Number(e.target.value), view[0] + step)])} />
        </div>
      )}
    </div>
  );
}
