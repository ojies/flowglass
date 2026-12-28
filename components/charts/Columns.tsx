'use client';
import { scaleBand, scaleLinear } from 'd3-scale';
import { useState } from 'react';
import { format, type ValueUnit } from '@/lib/format';
import { quarterLabel } from '@/lib/quarters';
import { columnPath, Legend, stepKeys, Tooltip, type Key } from './parts';
import { useWidth } from './useWidth';

export type ColumnRow = { quarter: string; values: Record<string, number | null> };

export function Columns({ rows, keys, unit, label, height = 260, negative }: {
  rows: ColumnRow[]; keys: Key[]; unit: ValueUnit; label: string; height?: number;
  /** Colour for bars below zero. */
  negative?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const m = { top: 12, right: 24, bottom: 28, left: 56 };
  const x = scaleBand().domain(rows.map((r) => r.quarter)).range([m.left, width - m.right]).paddingInner(0.28).paddingOuter(0.1);
  const inner = scaleBand().domain(keys.map((k) => k.id)).range([0, x.bandwidth()]).paddingInner(0.08);
  const all = rows.flatMap((r) => keys.map((k) => r.values[k.id] ?? 0));
  const y = scaleLinear().domain([Math.min(0, ...all), Math.max(0, ...all)]).nice(5).range([height - m.bottom, m.top]);
  const every = Math.ceil(rows.length / Math.max(1, Math.floor((width - 60) / 66)));
  const here = cursor === null ? null : rows[cursor]!;
  const mid = (q: string) => x(q)! + x.bandwidth() / 2;
  return (
    <div className="chart" ref={ref}>
      {keys.length > 1 && <Legend keys={keys} />}
      <svg data-chart viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${label}. Use the arrow keys to read values.`} tabIndex={0}
        onFocus={() => setCursor((c) => c ?? rows.length - 1)} onBlur={() => setCursor(null)} onKeyDown={stepKeys(rows.length, cursor, setCursor)}
        onPointerMove={(e) => setCursor(Math.max(0, Math.min(rows.length - 1, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - m.left) / x.step()))))}
        onPointerLeave={() => setCursor(null)}>
        {y.ticks(5).map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{format(unit, t, true)}</text>
          </g>
        ))}
        {here && <rect x={mid(here.quarter) - x.step() / 2} width={x.step()} y={m.top} height={height - m.top - m.bottom} className="hover" />}
        {rows.map((r, i) => (
          <g key={r.quarter}>
            {keys.map((k) => {
              const v = r.values[k.id];
              if (v === null || v === undefined) return null;
              return <path key={k.id} data-bar={k.id} fill={v < 0 && negative ? negative : k.color}
                d={columnPath(x(r.quarter)! + inner(k.id)!, inner.bandwidth(), y(0), y(v))} />;
            })}
            {(rows.length - 1 - i) % every === 0 && <text x={mid(r.quarter)} y={height - 8} textAnchor="middle">{quarterLabel(r.quarter)}</text>}
          </g>
        ))}
        <line x1={m.left} x2={width - m.right} y1={y(0)} y2={y(0)} className="zero" />
      </svg>
      <Tooltip x={here ? mid(here.quarter) : 0} width={width} reading={here && {
        title: quarterLabel(here.quarter),
        items: keys.map((k) => { const v = here.values[k.id]; return { label: k.label, color: k.color, value: v == null ? 'not reported' : format(unit, v) }; }),
      }} />
    </div>
  );
}
