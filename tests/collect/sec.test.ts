import { describe, expect, test } from 'vitest';
import fixture from '../fixtures/funds-2026q3.json';
import configs from '@/scripts/collect/funds.json';
import { describeGaps, keepGood } from '@/scripts/collect/funds';
import { parseFund, ytdToQuarters, type FundConfig } from '@/scripts/collect/sec';

type Fact = { start?: string; end: string; val: number; accn?: string; filed?: string };
const facts = (tags: Record<string, Fact[]>, unit = 'USD') => ({
  facts: { 'us-gaap': Object.fromEntries(Object.entries(tags).map(([k, rows]) =>
    [k, { units: { [unit]: rows.map((r) => ({ accn: 'a-1', filed: '2026-11-05', form: '10-Q', ...r })) } }])) },
});
const cfg: FundConfig = {
  ticker: 'T', cik: 1, inTags: ['In'], outTags: ['Out'], netTags: ['Net'],
  incomeTags: ['Income'], assetsTags: ['Assets'], btcTags: ['Btc'], fairValueTags: ['Fair'],
};
const Q2 = '2026-06-30', Q3 = '2026-09-30', S3 = '2026-07-01';
const assets = [{ end: Q2, val: 100 }, { end: Q3, val: 140 }];
const q3 = (f: unknown, price?: (d: string) => number | null) =>
  parseFund(f, cfg, price ?? (() => null)).find((r) => r.quarter === '2026Q3');

describe('ytdToQuarters', () => {
  test('turns running totals into quarters', () => {
    expect(ytdToQuarters([10, 25, 45])).toEqual([10, 15, 20]);
  });
  test('a missing total never becomes a two-quarter lump', () => {
    expect(ytdToQuarters([10, null, 45])).toEqual([10, null, null]);
  });
});

describe('parseFund', () => {
  test('uses reported inflow and outflow', () => {
    const f = facts({ In: [{ start: S3, end: Q3, val: 50 }], Out: [{ start: S3, end: Q3, val: 20 }], Income: [{ start: S3, end: Q3, val: 10 }], Assets: assets });
    expect(q3(f)).toMatchObject({ inflowUsd: 50, outflowUsd: 20, netAssetsUsd: 140, flowBasis: 'reported' });
  });
  test('works out the outflow from inflow and net change', () => {
    const f = facts({ In: [{ start: S3, end: Q3, val: 50 }], Net: [{ start: S3, end: Q3, val: 30 }], Income: [{ start: S3, end: Q3, val: 10 }], Assets: assets });
    expect(q3(f)).toMatchObject({ inflowUsd: 50, outflowUsd: 20, flowBasis: 'calculated' });
  });
  test('works out the inflow from the balance sheet', () => {
    const f = facts({ Out: [{ start: S3, end: Q3, val: 20 }], Income: [{ start: S3, end: Q3, val: 10 }], Assets: assets });
    expect(q3(f)).toMatchObject({ inflowUsd: 50, outflowUsd: 20, flowBasis: 'calculated' });
  });
  test('blocks flows that miss the balance sheet by more than 1%', () => {
    const f = facts({ In: [{ start: S3, end: Q3, val: 50 }], Out: [{ start: S3, end: Q3, val: 10 }], Income: [{ start: S3, end: Q3, val: 10 }], Assets: assets });
    expect(q3(f)).toMatchObject({ inflowUsd: null, outflowUsd: null, flowBasis: null });
  });
  test('one side alone stays missing, never zero', () => {
    expect(q3(facts({ In: [{ start: S3, end: Q3, val: 50 }] }))).toMatchObject({ inflowUsd: 50, outflowUsd: null });
  });
  test('a restated figure replaces the old one, once', () => {
    const f = facts({ In: [
      { start: S3, end: Q3, val: 40, filed: '2026-11-05', accn: 'old' }, { start: S3, end: Q3, val: 50, filed: '2027-02-01', accn: 'new' }] });
    const rows = parseFund(f, cfg, () => null).filter((r) => r.quarter === '2026Q3');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ inflowUsd: 50, filing: 'new' });
  });
  test('reads bitcoin held whatever unit label the filer chose', () => {
    expect(q3(facts({ Btc: [{ end: Q3, val: 126987.94243 }] }, 'pure'))).toMatchObject({ btcHeld: 126987.94243, btcBasis: 'reported' });
  });
  test('estimates bitcoin held from fair value and price', () => {
    expect(q3(facts({ Fair: [{ end: Q3, val: 1000 }] }), () => 50)).toMatchObject({ btcHeld: 20, btcBasis: 'estimated' });
  });
  test('finds the fourth quarter from the full year', () => {
    const quarter = (start: string, end: string, val: number) => ({ start, end, val });
    const f = facts({ In: [
      quarter('2026-01-01', '2026-03-31', 10), quarter('2026-04-01', Q2, 20), quarter(S3, Q3, 30),
      { start: '2026-01-01', end: '2026-12-31', val: 100, accn: 'annual' }] });
    expect(parseFund(f, cfg, () => null).find((r) => r.quarter === '2026Q4')).toMatchObject({ inflowUsd: 40, filing: 'annual' });
  });
  test('does not guess the fourth quarter when another quarter is missing', () => {
    const f = facts({ In: [{ start: '2026-01-01', end: '2026-03-31', val: 10 }, { start: '2026-01-01', end: '2026-12-31', val: 100 }] });
    expect(parseFund(f, cfg, () => null).some((r) => r.quarter === '2026Q4' && r.inflowUsd !== null)).toBe(false);
  });
  test('a filing that repeats a period gives the total, not a component or a flipped sign', () => {
    const f = facts({ In: [{ start: S3, end: Q3, val: 50 }, { start: S3, end: Q3, val: 2 }], Out: [{ start: S3, end: Q3, val: 20 }, { start: S3, end: Q3, val: -20 }] });
    expect(q3(f)).toMatchObject({ inflowUsd: 50, outflowUsd: 20 });
  });
  test('flipped signs do not corrupt running totals', () => {
    const f = facts({ Out: [{ start: '2026-01-01', end: Q2, val: -30 }, { start: '2026-01-01', end: Q3, val: 45 }] });
    expect(q3(f)).toMatchObject({ outflowUsd: 15 });
  });
  test('coins moved between funds are neither inflow nor outflow', () => {
    const f = facts({ In: [{ start: S3, end: Q3, val: 50 }], Out: [{ start: S3, end: Q3, val: 20 }], Income: [{ start: S3, end: Q3, val: 10 }], Assets: [{ end: Q2, val: 100 }, { end: Q3, val: 80 }] });
    const row = parseFund(f, { ...cfg, transfersUsd: { '2026Q3': -60 } }, () => null).find((r) => r.quarter === '2026Q3');
    expect(row).toMatchObject({ inflowUsd: 50, outflowUsd: 20, flowBasis: 'reported' });
  });
  test('ignores quarters before the fund opened', () => {
    const f = facts({ In: [{ start: '2026-04-01', end: Q2, val: 100 }, { start: S3, end: Q3, val: 50 }] });
    expect(parseFund(f, { ...cfg, openedEmpty: '2026Q3' }, () => null).map((r) => r.quarter)).toEqual(['2026Q3']);
  });
  test('returns to the original filing when a later one repeats only a component', () => {
    const f = facts({
      In: [{ start: S3, end: Q3, val: 50, filed: '2026-11-05', accn: 'old' }, { start: S3, end: Q3, val: 3, filed: '2027-11-05', accn: 'new' }],
      Out: [{ start: S3, end: Q3, val: 20, filed: '2026-11-05', accn: 'old' }, { start: S3, end: Q3, val: 0, filed: '2027-11-05', accn: 'new' }],
      Income: [{ start: S3, end: Q3, val: 10 }], Assets: assets });
    expect(q3(f)).toMatchObject({ inflowUsd: 50, outflowUsd: 20, flowBasis: 'reported', filing: 'old' });
  });
});

test('missing flow figures are named once per fund and quarter', () => {
  const gap = (ticker: string, quarter: string, missing: 'inflow' | 'outflow') => ({ ticker, quarter, missing });
  expect(describeGaps([gap('BTCO', '2026Q3', 'inflow'), gap('BTCO', '2026Q3', 'outflow')])).toBe('blocked: BTCO 2026Q3');
  expect(describeGaps([])).toBeUndefined();
});

test.each([
  ['FBTC', 'inflowUsd', 2_251_040_000], ['FBTC', 'outflowUsd', 1_452_820_000],
  ['GBTC', 'inflowUsd', 40_219_000], ['GBTC', 'outflowUsd', 797_086_000],
  ['GBTC', 'btcHeld', 126_987.94243], ['IBIT', 'btcHeld', 801_033],
] as const)('%s %s is read from a saved 2026 Q3 filing', (ticker, field, expected) => {
  const cfg = configs.find((c) => c.ticker === ticker) as FundConfig;
  const row = parseFund(fixture[ticker], cfg, () => 83_500).find((r) => r.quarter === '2026Q3')!;
  expect(Math.abs(row[field]! / expected - 1)).toBeLessThan(1e-4);
});

const fund = (quarter: string, inflowUsd: number | null, btcHeld: number | null) => ({
  ticker: 'A', quarter, inflowUsd, outflowUsd: inflowUsd, flowBasis: null, netAssetsUsd: 1, btcHeld, btcBasis: null, filing: 'x',
});
const supply = () => 20_000_000;
test('a figure that stops passing its checks keeps its last good value and is named', () => {
  const r = keepGood([fund('2026Q2', null, 100)], [fund('2026Q2', 5, 100)], supply);
  expect(r.rows[0]).toMatchObject({ inflowUsd: 5, btcHeld: 100 });
  expect(r.blocked).toEqual(['A 2026Q2']);
});
test('a fund holding that jumps, collapses or passes 5% of supply is withheld', () => {
  for (const bad of [301, 33, 1_100_000]) {
    const r = keepGood([fund('2026Q2', 5, 100), fund('2026Q3', 5, bad)], [], supply);
    expect(r.rows[1]).toMatchObject({ inflowUsd: 5, btcHeld: null });
  }
});
