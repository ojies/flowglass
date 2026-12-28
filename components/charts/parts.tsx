'use client';
import type { KeyboardEvent } from 'react';

export type Key = { id: string; label: string; color: string; dashed?: boolean };

export function Legend({ keys }: { keys: Key[] }) {
  return (
    <ul className="legend">
      {keys.map((k) => (
        <li key={k.id}>
          <svg width="18" height="10" aria-hidden="true">
            <line x1="0" x2="18" y1="5" y2="5" stroke={k.color} strokeWidth="4" strokeDasharray={k.dashed ? '4 3' : undefined} />
          </svg>
          {k.label}
        </li>
      ))}
    </ul>
  );
}

export function Choices<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string; disabled?: string }[]; value: T | null; onChange: (v: T) => void;
}) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} disabled={Boolean(o.disabled)}
          title={o.disabled} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Left and right move through points; Home and End jump; Escape clears. */
export function stepKeys(count: number, index: number | null, set: (i: number | null) => void) {
  return (e: KeyboardEvent) => {
    const at = index ?? count - 1;
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: count - 1 }[e.key];
    if (e.key === 'Escape') return set(null);
    if (next === undefined) return;
    e.preventDefault();
    set(Math.max(0, Math.min(count - 1, next)));
  };
}

export type Reading = { title: string; items: { label: string; value: string; color?: string }[] };
export function Tooltip({ reading, x, width }: { reading: Reading | null; x: number; width: number }) {
  return (
    <>
      {reading && (
        <div className="tooltip" aria-hidden="true"
          style={x > width / 2 ? { right: width - x + 12 } : { left: x + 12 }}>
          <strong>{reading.title}</strong>
          {reading.items.map((i) => (
            <span key={i.label}><i style={{ background: i.color ?? 'transparent' }} />{i.label}<b>{i.value}</b></span>
          ))}
        </div>
      )}
      <p role="status" className="sr-only">
        {reading && `${reading.title}: ${reading.items.map((i) => `${i.label} ${i.value}`).join(', ')}`}
      </p>
    </>
  );
}

const hits = (a: number[], b: number[]) => a[1]! > b[0]! && a[0]! < b[1]! && a[3]! > b[2]! && a[2]! < b[3]!;

/** Puts each label beside its dot, or above or below when something is in the way. */
export function placeLabels(dots: { x: number; y: number; w: number }[]): { x: number; y: number }[] {
  const taken = dots.map((d) => [d.x - 10, d.x + 10, d.y - 10, d.y + 10]);
  return dots.map((d) => {
    const spots = [[16, 0], [0, -20], [0, 22], [16, -34], [16, 36], [16, -50], [16, 52]].map(([dx, dy]) => ({ x: d.x + dx!, y: d.y + dy! }));
    const box = (s: { x: number; y: number }) => [s.x, s.x + d.w, s.y - 8, s.y + 8];
    const spot = spots.find((s) => !taken.some((t) => hits(box(s), t))) ?? spots[0]!;
    taken.push(box(spot));
    return spot;
  });
}

/** Moves labels apart so none overlap, keeping their order. */
export function spread(ys: number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  let floor = top;
  for (const o of order) { o.y = Math.max(o.y, floor); floor = o.y + gap; }
  let ceiling = bottom;
  for (const o of [...order].reverse()) { o.y = Math.min(o.y, ceiling); ceiling = o.y - gap; }
  const out = [...ys];
  for (const o of order) out[o.i] = o.y;
  return out;
}

/** A column with its outer end rounded and its base square on zero. */
export function columnPath(x: number, w: number, zero: number, end: number): string {
  const r = Math.min(4, w / 2, Math.abs(end - zero)), s = end < zero ? 1 : -1;
  return `M${x},${zero}V${end + s * r}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end + s * r}V${zero}Z`;
}
