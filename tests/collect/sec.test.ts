import { describe, expect, test } from 'vitest';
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
});
