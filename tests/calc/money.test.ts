import { expect, test } from 'vitest';
import type { Series } from '@/lib/types';
import { accrue, annualisedRisk, compareMoneys, drawdown, lastCommonMonth, monthlyAverage, realAnnualReturn } from '@/lib/calc/money';

const s = (id: string, points: [string, number][]): Series => ({
  id, label: id, unit: 'usd', frequency: 'D', source: { name: 'S', url: 'https://example.org', licence: 'public' },
  fetchedAt: '2026-12-28T00:00:00Z', lastDate: points.at(-1)![0], points,
});

test('real return removes inflation and is per year', () => {
  expect(realAnnualReturn(100, 121, 100, 110, 2)).toBeCloseTo(0.04881, 5);
});
test('risk is the sample deviation of monthly returns, per year', () => {
  expect(annualisedRisk([0.01, -0.01])).toBeCloseTo(0.04899, 5);
});
test('drawdown measures from the earlier peak', () => {
  expect(drawdown([100, 120, 60, 90])).toEqual([0, 0, -0.5, -0.25]);
});
test('monthly average groups by calendar month', () => {
  expect(monthlyAverage(s('p', [['2026-01-01', 1], ['2026-01-31', 3], ['2026-02-01', 5]])).points)
    .toEqual([['2026-01-01', 2], ['2026-02-01', 5]]);
});
test('interest accrues daily and carries the last rate over closed days', () => {
  const out = accrue(s('r', [['2026-01-01', 3.65], ['2026-01-04', 7.3]]), '2026-01-01', '2026-01-05').points;
  expect(out[0]).toEqual(['2026-01-01', 100]);
  expect(out).toHaveLength(5);
  expect(out[4]![1]).toBeCloseTo(100 * 1.0001 ** 3 * 1.0002, 8);
});

function months(from: number, to: number): string[] {
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const m = from + i; return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`;
  });
}
test('comparison stops at the last month with CPI and idle dollars carry no risk', () => {
  const all = months(2024 * 12, 2026 * 12 + 11);               // to Dec 2026
  const flat = (id: string, v: number) => s(id, all.map((d) => [d, v]));
  const input = {
    btc: s('btc', all.map((d, i) => [d, 100 * 1.01 ** i])), gold: flat('gold', 10), eurusd: flat('eurusd', 1),
    tbill: flat('tbill', 0), ecb: flat('ecb', 0), cpi: s('cpi', all.slice(0, -1).map((d) => [d, 100])),
  };
  const rows = compareMoneys(1, input);
  expect(rows.map((r) => r.money)).toEqual(['usd-idle', 'usd-tbill', 'eur', 'gold', 'btc']);
  expect(rows.every((r) => r.from === '2025-11' && r.to === '2026-11')).toBe(true);
  expect(rows[0]).toMatchObject({ realReturn: 0, risk: 0, worstFall: 0 });
  expect(rows[4]!.realReturn).toBeCloseTo(1.01 ** 12 - 1, 8);
});

test('a stale interest rate ends the comparison, not carried forward', () => {
  const to = (id: string, d: string) => s(id, [['2024-01-01', 1], [d, 1]]);
  const input = { btc: to('btc', '2026-12-01'), gold: to('gold', '2026-11-01'), eurusd: to('eurusd', '2026-12-01'),
    tbill: to('tbill', '2026-08-03'), ecb: to('ecb', '2026-12-01'), cpi: to('cpi', '2026-11-01') };
  expect(lastCommonMonth(input)).toBe('2026-08');
});
