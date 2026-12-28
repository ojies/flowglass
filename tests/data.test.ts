import { expect, test } from 'vitest';
import { readFundQuarters, readSeries } from '@/lib/data';

const IDS = ['btc-price', 'btc-supply', 'btc-issued', 'btc-fees', 'btc-tx', 'btc-addresses', 'btc-exchange', 'tbill-3m',
  'real-10y', 'cpi', 'ecb-deposit', 'eurusd', 'gold', 'm2', 'us-debt'];

test.each(IDS)('%s is stored and valid', (id) => {
  expect(readSeries(id).id).toBe(id);
});

test.each([
  ['FBTC', 'inflowUsd', 2_251_040_000], ['FBTC', 'outflowUsd', 1_452_820_000],
  ['GBTC', 'inflowUsd', 40_219_000], ['GBTC', 'outflowUsd', 797_086_000],
  ['GBTC', 'btcHeld', 126_987.94243], ['IBIT', 'btcHeld', 801_033],
] as const)('%s %s for 2026 Q3 matches the filing', (ticker, field, expected) => {
  const row = readFundQuarters().find((r) => r.ticker === ticker && r.quarter === '2026Q3')!;
  expect(Math.abs(row[field]! / expected - 1)).toBeLessThan(1e-4);
});
