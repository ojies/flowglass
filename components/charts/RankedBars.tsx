import { format, signed, type ValueUnit } from '@/lib/format';

export type RankedRow = { id: string; label: string; value: number; color: string; note?: string };

/** Horizontal bars; when any value is negative, zero sits inside the plot. */
export function RankedBars({ rows, unit, label, plus }: {
  rows: RankedRow[]; unit: ValueUnit; label: string;
  /** Show a plus sign on gains. */
  plus?: boolean;
}) {
  const hi = Math.max(0, ...rows.map((r) => r.value)), lo = Math.min(0, ...rows.map((r) => r.value)), span = hi - lo || 1;
  return (
    <ul className="chart ranked" aria-label={label}>
      {rows.map((r) => (
        <li key={r.id}>
          <span className="who">{r.label}{r.note && <small>{r.note}</small>}</span>
          <span className="track">
            <span className="bar" style={{
              left: `${((Math.min(0, r.value) - lo) / span) * 100}%`, width: `${Math.max(0.4, (Math.abs(r.value) / span) * 100)}%`, background: r.color,
            }} />
          </span>
          <b>{(plus ? signed : format)(unit, r.value)}</b>
        </li>
      ))}
    </ul>
  );
}
