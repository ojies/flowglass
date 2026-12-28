'use client';
import { scaleBand, scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { useState } from 'react';
import { format, signed } from '@/lib/format';
import { quarterLabel } from '@/lib/quarters';
import { Legend, stepKeys, Tooltip } from './parts';
import { COLORS } from './theme';
import { useWidth } from './useWidth';

export type FlowRow = { quarter: string; inflow: number; outflow: number; net: number; complete: boolean };

export function FlowBars({ rows, label, height = 380 }: { rows: FlowRow[]; label: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const m = { top: 14, right: 24, bottom: 28, left: 56 };
  const x = scaleBand().domain(rows.map((r) => r.quarter)).range([m.left, width - m.right]).padding(0.32);
  const y = scaleLinear().domain([-Math.max(...rows.map((r) => r.outflow)), Math.max(...rows.map((r) => r.inflow))]).nice(6).range([height - m.bottom, m.top]);
  const mid = (q: string) => x(q)! + x.bandwidth() / 2, every = Math.ceil(rows.length / Math.max(1, Math.floor(width / 78)));
  const here = cursor === null ? null : rows[cursor]!;
  return (
    <div className="chart" ref={ref}>
      <Legend keys={[{ id: 'in', label: 'Money in', color: COLORS.in }, { id: 'out', label: 'Money out', color: COLORS.out }, { id: 'net', label: 'Net', color: COLORS.ink }]} />
      <svg data-chart viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${label}. Use the arrow keys to read values.`} tabIndex={0}
        onFocus={() => setCursor((c) => c ?? rows.length - 1)} onBlur={() => setCursor(null)} onKeyDown={stepKeys(rows.length, cursor, setCursor)}
        onPointerMove={(e) => setCursor(Math.max(0, Math.min(rows.length - 1, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - m.left) / x.step()))))}
        onPointerLeave={() => setCursor(null)}>
        {y.ticks(6).map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{format('usd', Math.abs(t), true)}</text>
          </g>
        ))}
        {here && <rect x={mid(here.quarter) - x.step() / 2} width={x.step()} y={m.top} height={height - m.top - m.bottom} className="hover" />}
        {rows.map((r, i) => (
          <g key={r.quarter} opacity={r.complete ? 1 : 0.45}>
            <rect data-in x={x(r.quarter)} width={x.bandwidth()} y={y(r.inflow)} height={y(0) - y(r.inflow)} rx="3" fill={COLORS.in} />
            <rect data-out x={x(r.quarter)} width={x.bandwidth()} y={y(0)} height={y(-r.outflow) - y(0)} rx="3" fill={COLORS.out} />
            {(rows.length - 1 - i) % every === 0 && <text x={mid(r.quarter)} y={height - 8} textAnchor="middle">{quarterLabel(r.quarter)}</text>}
          </g>
        ))}
        <line data-zero x1={m.left} x2={width - m.right} y1={y(0)} y2={y(0)} className="zero" />
        <path d={line<FlowRow>().x((r) => mid(r.quarter)).y((r) => y(r.net))(rows)!} fill="none" stroke="#fff" strokeWidth="5" />
        <path d={line<FlowRow>().x((r) => mid(r.quarter)).y((r) => y(r.net))(rows)!} fill="none" stroke={COLORS.ink} strokeWidth="2" />
        {rows.map((r) => <circle key={r.quarter} cx={mid(r.quarter)} cy={y(r.net)} r="4.5" fill={COLORS.ink} stroke="#fff" strokeWidth="2" />)}
      </svg>
      <Tooltip x={here ? mid(here.quarter) : 0} width={width} reading={here && {
        title: `${quarterLabel(here.quarter)}${here.complete ? '' : ', incomplete'}`,
        items: [{ label: 'In', value: format('usd', here.inflow), color: COLORS.in }, { label: 'Out', value: format('usd', here.outflow), color: COLORS.out },
          { label: 'Net', value: signed('usd', here.net), color: COLORS.ink }],
      }} />
    </div>
  );
}
