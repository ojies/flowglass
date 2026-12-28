import { describe, expect, test } from 'vitest';
import { fundQuarterSchema, seriesSchema } from '@/lib/types';

const series = {
  id: 'btc-price', label: 'Bitcoin price', unit: 'usd', frequency: 'D',
  source: { name: 'Coin Metrics', url: 'https://coinmetrics.io', licence: 'CC BY-NC 4.0' },
  fetchedAt: '2026-12-28T00:00:00Z', lastDate: '2026-12-24',
  points: [['2026-12-23', 46998.79], ['2026-12-24', 49214.1]],
};
const fund = {
  ticker: 'FBTC', quarter: '2026Q3', inflowUsd: 1, outflowUsd: 2, netAssetsUsd: 3,
  flowBasis: 'reported',
  btcHeld: 4, btcBasis: 'reported', filing: '0000000000-26-000001',
};

describe('seriesSchema', () => {
  test('accepts a valid series', () => {
    expect(seriesSchema.safeParse(series).success).toBe(true);
  });
  test('rejects dates that are out of order', () => {
    const points = [['2026-12-24', 1], ['2026-12-23', 2], ['2026-12-24', 3]];
    expect(seriesSchema.safeParse({ ...series, points }).success).toBe(false);
  });
  test('rejects NaN', () => {
    const points = [['2026-12-24', Number.NaN]];
    expect(seriesSchema.safeParse({ ...series, points }).success).toBe(false);
  });
  test('rejects a last date that is not the final point', () => {
    expect(seriesSchema.safeParse({ ...series, lastDate: '2026-12-25' }).success).toBe(false);
  });
});

describe('fundQuarterSchema', () => {
  test('keeps a missing inflow as null', () => {
    expect(fundQuarterSchema.parse({ ...fund, inflowUsd: null }).inflowUsd).toBeNull();
  });
  test('rejects a fifth quarter', () => {
    expect(fundQuarterSchema.safeParse({ ...fund, quarter: '2026Q5' }).success).toBe(false);
  });
});
