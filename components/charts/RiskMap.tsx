'use client';
import { scaleLinear } from 'd3-scale';
import { useState } from 'react';
import { format, signed } from '@/lib/format';
import { Choices, placeLabels } from './parts';
import { useWidth } from './useWidth';

export type MoneyPoint = { id: string; label: string; color: string; realReturn: number; risk: number; worstFall: number };
export type Period = { years: number; from: string; to: string; points: MoneyPoint[] };

export function RiskMap({ periods, initial, label, height = 430 }: { periods: Period[]; initial: number; label: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [years, setYears] = useState(initial);
  const [picked, setPicked] = useState<string | null>(null);
  const period = periods.find((p) => p.years === years)!;
  const m = { top: 24, right: width < 560 ? 84 : 120, bottom: 46, left: 56 };
  // One scale for every range, so a change of range moves the dots and not the axes.
  const all = periods.flatMap((p) => p.points);
  const x = scaleLinear().domain([0, Math.max(...all.map((p) => p.risk))]).nice().range([m.left + 14, width - m.right]);
  const y = scaleLinear().domain([Math.min(0, ...all.map((p) => p.realReturn)), Math.max(...all.map((p) => p.realReturn))]).nice().range([height - m.bottom, m.top]);
  const labels = placeLabels(period.points.map((p) => ({ x: x(p.risk), y: y(p.realReturn), w: p.label.length * 7.6 })));
  const shown = period.points.find((p) => p.id === picked);
  return (
    <div className="chart" ref={ref}>
      <div className="controls">
        <Choices label="Time range" value={years} onChange={setYears}
          options={periods.map((p) => ({ value: p.years, label: p.years === 1 ? '1 year' : `${p.years} years` }))} />
      </div>
      <svg data-chart viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="group" aria-label={label}>
        <rect x={m.left} y={y(0)} width={width - m.right - m.left + 14} height={height - m.bottom - y(0)} className="losing" />
        <text className="axis" x={m.left + 8} y={height - m.bottom - 8}>Lost buying power</text>
        {y.ticks(6).map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right + 14} y1={y(t)} y2={y(t)} className={t === 0 ? 'zero' : 'grid'} />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{format('share', t, true)}</text>
          </g>
        ))}
        {x.ticks(width < 560 ? 4 : 7).map((t) => <text key={t} x={x(t)} y={height - 26} textAnchor="middle">{format('share', t, true)}</text>)}
        <text className="axis" x={0} y={12}>Yearly change in buying power, after inflation</text>
        <text className="axis" x={width < 560 ? width : width - m.right + 14} y={height - 6} textAnchor="end">Risk: how much its value swings in a year</text>
        {period.points.map((p, i) => (
          <g key={p.id} tabIndex={0} role="img" className="money"
            aria-label={`${p.label}: ${signed('share', p.realReturn)} a year after inflation, risk ${format('share', p.risk)}, worst fall of its monthly average ${format('share', p.worstFall)}`}
            onPointerEnter={() => setPicked(p.id)} onPointerLeave={() => setPicked(null)} onFocus={() => setPicked(p.id)} onBlur={() => setPicked(null)}>
            <circle cx={x(p.risk)} cy={y(p.realReturn)} r="22" fill="transparent" />
            {Math.abs(labels[i]!.y - y(p.realReturn)) > 24 && <line x1={x(p.risk)} y1={y(p.realReturn)} x2={labels[i]!.x + 4} y2={labels[i]!.y} stroke={p.color} />}
            <circle data-money={p.id} cx={x(p.risk)} cy={y(p.realReturn)} r="9" fill={p.color} stroke="#fff" strokeWidth="2" className="dot" />
            <text className="name" x={labels[i]!.x} y={labels[i]!.y} dy="0.32em">{p.label}</text>
          </g>
        ))}
      </svg>
      {shown && (
        <div className="tooltip" aria-hidden="true" style={x(shown.risk) > width / 2 ? { right: width - x(shown.risk) + 20, top: 60 } : { left: x(shown.risk) + 20, top: 60 }}>
          <strong>{shown.label}</strong>
          <span>After inflation, a year<b>{signed('share', shown.realReturn)}</b></span>
          <span>Risk<b>{format('share', shown.risk)}</b></span>
          <span>Worst fall, monthly average<b>{format('share', shown.worstFall)}</b></span>
        </div>
      )}
    </div>
  );
}
