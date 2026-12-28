import { expect, test } from 'vitest';
import { absorption, filedQuarters, quarterTotals } from '@/lib/calc/flows';
import type { CompanyQuarter, FundQuarter } from '@/lib/types';

const f = (ticker: string, quarter: string, inflowUsd: number | null, outflowUsd: number | null, btcHeld: number | null): FundQuarter => ({
  ticker, quarter, inflowUsd, outflowUsd, flowBasis: 'reported', netAssetsUsd: 1, btcHeld, btcBasis: 'reported', filing: 'x',
});
const c = (ticker: string, quarter: string, btcHeld: number, miner = false): CompanyQuarter => ({
  ticker, name: ticker, quarter, btcHeld, btcBasis: 'reported', arrivedBtc: 0, miner, filing: 'x',
});

test('nets inflow against outflow and keeps a running total', () => {
  const t = quarterTotals([f('A', '2026Q2', 10, 5, 100), f('A', '2026Q3', 50, 20, 100)]);
  expect(t.map((r) => [r.net, r.cumulativeNet])).toEqual([[5, 5], [30, 35]]);
});
test('a fund with one side missing is left out and counted as missing', () => {
  const t = quarterTotals([f('A', '2026Q3', 50, 20, 950), f('B', '2026Q3', 9, null, 50)]).at(-1)!;
  expect(t).toMatchObject({ inflow: 50, outflow: 20, fundsIncluded: 1, fundsKnown: 2, complete: true });
});
test('a quarter is incomplete when the funds included held under 90% of the coins', () => {
  const t = quarterTotals([f('A', '2026Q2', 1, 1, 800), f('B', '2026Q2', 1, 1, 200), f('A', '2026Q3', 5, 1, 800)]).at(-1)!;
  expect(t).toMatchObject({ fundsIncluded: 1, fundsKnown: 2, complete: false });
});

const input = (funds: FundQuarter[], companies: CompanyQuarter[], openedEmpty: Record<string, string> = {}) =>
  ({ funds, companies, minted: () => 45, openedEmpty });

test('absorption divides net buying by new coins', () => {
  const r = absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 110)], [c('S', '2026Q2', 100), c('S', '2026Q3', 120)]))!;
  expect(r).toMatchObject({ minted: 45, etfNet: 10, companyNet: 20, transferredIn: 0 });
  expect(r.ratio).toBeCloseTo(0.6667, 4);
});
test('coins that arrive with a new holder are not buying', () => {
  const r = absorption('2026Q3', input(
    [f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100), f('OLD', '2026Q3', 0, 0, 600_000)],
    [c('S', '2026Q2', 100), c('S', '2026Q3', 100), c('NEW', '2026Q3', 43_514)]))!;
  expect(r).toMatchObject({ etfNet: 0, companyNet: 0, transferredIn: 643_514 });
});
test('coins received in a merger are not buying', () => {
  const r = absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100)],
    [c('S', '2026Q2', 100), { ...c('S', '2026Q3', 170), arrivedBtc: 50 }]))!;
  expect(r).toMatchObject({ companyNet: 20, transferredIn: 50 });
});
test('a fund that opened empty did buy its first coins', () => {
  const r = absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100), f('N', '2026Q3', 0, 0, 7)],
    [c('S', '2026Q2', 100), c('S', '2026Q3', 100)], { N: '2026Q3' }))!;
  expect(r.etfNet).toBe(7);
});
test('coins miners keep are listed apart from buying', () => {
  const r = absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100)],
    [c('S', '2026Q2', 100), c('S', '2026Q3', 100), c('M', '2026Q2', 5, true), c('M', '2026Q3', 9, true)]))!;
  expect(r).toMatchObject({ companyNet: 0, minerNet: 4, ratio: 0 });
});
test('a large holder that has not filed leaves the quarter blank, not a sale', () => {
  expect(absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100), f('B', '2026Q2', 0, 0, 900)],
    [c('S', '2026Q2', 100), c('S', '2026Q3', 100)]))).toBeNull();
});

test('a quarter only some holders have filed is held back', () => {
  const rows = [f('A', '2026Q3', 1, 1, 900), f('B', '2026Q3', 1, 1, 100), f('B', '2026Q4', 1, 1, 100)];
  expect(filedQuarters(rows).map((r) => r.quarter)).toEqual(['2026Q3', '2026Q3']);
  expect(filedQuarters([...rows, f('A', '2026Q4', 1, 1, 950)])).toHaveLength(4);
});
test('a quarter waits for the one before it', () => {
  const rows = [f('A', '2026Q2', 1, 1, 900), f('B', '2026Q3', 1, 1, 10), f('B', '2026Q4', 1, 1, 10)];
  expect(filedQuarters(rows).map((r) => r.quarter)).toEqual(['2026Q2']);
});
test('a holder back after a missed quarter is neither buying nor arriving', () => {
  const r = absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100), f('B', '2026Q1', 0, 0, 50), f('B', '2026Q3', 0, 0, 50)],
    [c('S', '2026Q2', 100), c('S', '2026Q3', 100)]))!;
  expect(r).toMatchObject({ etfNet: 0, transferredIn: 0 });
});
test('miners that have not filed are unknown, not zero', () => {
  const r = absorption('2026Q3', input([f('A', '2026Q2', 0, 0, 100), f('A', '2026Q3', 0, 0, 100)],
    [c('S', '2026Q2', 100), c('S', '2026Q3', 100), c('M', '2026Q2', 5, true)]))!;
  expect(r.minerNet).toBeNull();
});
