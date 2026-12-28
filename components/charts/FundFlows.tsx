'use client';
import { useState } from 'react';
import { format } from '@/lib/format';
import { quarterLabel } from '@/lib/quarters';
import { COLORS } from './theme';

export type FundFlow = { ticker: string; quarter: string; inflow: number | null; outflow: number | null; calculated: boolean };

export function FundFlows({ rows, quarters, label }: { rows: FundFlow[]; quarters: string[]; label: string }) {
  const [quarter, setQuarter] = useState(quarters.at(-1)!);
  const now = rows.filter((r) => r.quarter === quarter)
    .sort((a, b) => (b.inflow ?? 0) + (b.outflow ?? 0) - (a.inflow ?? 0) - (a.outflow ?? 0));
  const max = Math.max(...now.map((r) => Math.max(r.inflow ?? 0, r.outflow ?? 0)));
  const bar = (v: number, side: 'in' | 'out') => v > 0 && (
    <span {...{ [`data-${side}`]: '' }} className="bar" style={{ width: `${Math.max(0.4, (v / max) * 100)}%`, background: COLORS[side] }} />
  );
  return (
    <div className="chart funds">
      <label className="select">Quarter
        <select value={quarter} onChange={(e) => setQuarter(e.target.value)}>
          {[...quarters].reverse().map((q) => <option key={q} value={q}>{quarterLabel(q)}</option>)}
        </select>
      </label>
      <div className="fund-head" aria-hidden="true"><span /><span>Money out</span><span>Money in</span></div>
      <ul aria-label={label}>
        {now.map((r) => (
          <li key={r.ticker} data-testid={`fund-${r.ticker}`}>
            <b>{r.ticker}{r.calculated && <abbr title="One side is worked out from the fund's balance sheet">*</abbr>}</b>
            <span className="side out">{r.outflow === null ? null : <>{bar(r.outflow, 'out')}<span className="value">{format('usd', r.outflow)}</span></>}</span>
            <span className="side in">{r.inflow === null ? null : <>{bar(r.inflow, 'in')}<span className="value">{format('usd', r.inflow)}</span></>}</span>
            {(r.inflow === null || r.outflow === null) && <em>not reported</em>}
          </li>
        ))}
      </ul>
      {now.some((r) => r.calculated) && <p className="note">* One side is worked out from the fund’s balance sheet.</p>}
    </div>
  );
}
