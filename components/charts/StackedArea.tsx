'use client';
import { scaleLinear, scalePoint } from 'd3-scale';
import { area, stack } from 'd3-shape';
import { useState } from 'react';
import { format, type ValueUnit } from '@/lib/format';
import { quarterLabel } from '@/lib/quarters';
import { Legend, stepKeys, Tooltip, type Key } from './parts';
import { COLORS } from './theme';
import { useWidth } from './useWidth';

export function StackedArea({ rows, keys, unit, label, height = 340 }: {
  rows: { quarter: string; values: Record<string, number> }[]; keys: Key[]; unit: ValueUnit; label: string; height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const m = { top: 12, right: 32, bottom: 28, left: 56 };
  const x = scalePoint().domain(rows.map((r) => r.quarter)).range([m.left, width - m.right]);
  const total = (r: (typeof rows)[number]) => keys.reduce((a, k) => a + r.values[k.id]!, 0);
  const y = scaleLinear().domain([0, Math.max(...rows.map(total))]).nice().range([height - m.bottom, m.top]);
  const layers = stack<(typeof rows)[number]>().keys(keys.map((k) => k.id)).value((r, k) => r.values[k]!)(rows);
  const every = Math.ceil(rows.length / Math.max(1, Math.floor((width - 60) / 70)));
  const here = cursor === null ? null : rows[cursor]!;
  return (
    <div className="chart" ref={ref}>
      <Legend keys={keys} />
      <svg data-chart viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${label}. Use the arrow keys to read values.`} tabIndex={0}
        onFocus={() => setCursor((c) => c ?? rows.length - 1)} onBlur={() => setCursor(null)} onKeyDown={stepKeys(rows.length, cursor, setCursor)}
        onPointerMove={(e) => setCursor(Math.max(0, Math.min(rows.length - 1, Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - m.left) / x.step()))))}
        onPointerLeave={() => setCursor(null)}>
        {y.ticks(5).map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{format(unit, t, true)}</text>
          </g>
        ))}
        {layers.map((l, i) => (
          <path key={l.key} data-layer={l.key} fill={keys[i]!.color} stroke="#fff" strokeWidth="2"
            d={area<(typeof l)[number]>().x((p) => x(p.data.quarter)!).y0((p) => y(p[0])).y1((p) => y(p[1]))(l)!} />
        ))}
        {rows.map((r, i) => (rows.length - 1 - i) % every === 0 && <text key={r.quarter} x={x(r.quarter)} y={height - 8} textAnchor="middle">{quarterLabel(r.quarter)}</text>)}
        {here && <line x1={x(here.quarter)} x2={x(here.quarter)} y1={m.top} y2={height - m.bottom} stroke={COLORS.ink} />}
      </svg>
      <Tooltip x={here ? x(here.quarter)! : 0} width={width} reading={here && {
        title: quarterLabel(here.quarter),
        items: [...keys.map((k) => ({ label: k.label, color: k.color, value: format(unit, here.values[k.id]!) })), { label: 'Together', value: format(unit, total(here)) }],
      }} />
    </div>
  );
}
