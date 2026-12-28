import { expect, test } from 'vitest';
import { checkHolding, holderShares } from '@/lib/calc/holders';
import { calendarQuarter, parseHoldings } from '@/scripts/collect/companies';

test('an impossible holding is blocked', () => {
  expect(checkHolding(1_719_000, 20_000_000, null, false)).toBe('blocked');
});
test('a jump above three times is blocked unless reviewed', () => {
  expect(checkHolding(3_001, 20_000_000, 1_000, false)).toBe('blocked');
  expect(checkHolding(3_001, 20_000_000, 1_000, true)).toBe('ok');
});
test('Strategy, already growing, passes', () => {
  expect(checkHolding(847_666, 20_100_000, 846_000, false)).toBe('ok');
});

test('fiscal quarters map to the nearest calendar quarter', () => {
  expect(['2026-01-31', '2026-05-02', '2026-08-01', '2026-10-31', '2026-09-30'].map(calendarQuarter))
    .toEqual(['2025Q4', '2026Q1', '2026Q2', '2026Q3', '2026Q3']);
});

const facts = (units: Record<string, number>, fair: Record<string, number>) => ({ facts: { 'us-gaap': {
  CryptoAssetNumberOfUnits: { units: Object.fromEntries(Object.entries(units).map(([u, val]) => [u, [{ end: '2026-06-30', val, accn: 'a', filed: '2026-08-01' }]])) },
  ...Object.fromEntries(Object.entries(fair).map(([k, val]) => [k, { units: { USD: [{ end: '2026-06-30', val, accn: 'a', filed: '2026-08-01' }] } }])),
} } });
const cfg = { ticker: 'T', name: 'T', cik: 1, miner: false };
const one = (f: unknown) => parseHoldings(f, cfg, () => 100)[0];

test('uses the filed coin count when it agrees with the dollar value', () => {
  expect(one(facts({ item: 10 }, { CryptoAssetFairValue: 1_010 }))).toMatchObject({ btcHeld: 10, btcBasis: 'reported' });
});
test('a coin count on the wrong scale falls back to dollar value over price', () => {
  expect(one(facts({ Bitcoin: 1_719_000 }, { CryptoAssetFairValue: 1_000 }))).toMatchObject({ btcHeld: 10, btcBasis: 'estimated' });
});
test('adds current and non-current value when the total is only a component', () => {
  expect(one(facts({}, { CryptoAssetFairValue: 100, CryptoAssetFairValueCurrent: 800, CryptoAssetFairValueNoncurrent: 200 })))
    .toMatchObject({ btcHeld: 10, btcBasis: 'estimated' });
});

test('shares add up to the whole supply', () => {
  const fund = { ticker: 'A', quarter: '2026Q3', inflowUsd: 0, outflowUsd: 0, flowBasis: null, netAssetsUsd: 0, btcHeld: 10, btcBasis: null, filing: '' };
  const comp = { ticker: 'S', name: 'S', quarter: '2026Q3', btcHeld: 20, btcBasis: 'reported' as const, arrivedBtc: 0, miner: false, filing: '' };
  expect(holderShares([fund], [comp], () => 100)).toEqual([{ quarter: '2026Q3', etf: 10, companies: 20, other: 70 }]);
});

test('a count read from the filing text fills a quarter the tags miss', () => {
  const rows = parseHoldings({ facts: { 'us-gaap': {} } }, { ...cfg, fromFilings: { '2025Q1': { btc: 528_185, filing: 'f' } } }, () => null);
  expect(rows).toEqual([{ ticker: 'T', name: 'T', quarter: '2025Q1', btcHeld: 528_185, btcBasis: 'reported', arrivedBtc: 0, miner: false, filing: 'f' }]);
});
test('a count is trusted over dollar value when coins are pledged off the balance sheet', () => {
  expect(parseHoldings(facts({ bitcoin: 4_709 }, { CryptoAssetFairValue: 100 }), { ...cfg, trustCount: true }, () => 100)[0])
    .toMatchObject({ btcHeld: 4_709, btcBasis: 'reported' });
});

test('a holding that falls to under a third is blocked unless reviewed', () => {
  expect(checkHolding(1, 20_000_000, 4_710, false)).toBe('blocked');
  expect(checkHolding(2_418, 20_000_000, 11_380, true)).toBe('ok');
});
