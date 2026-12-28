import { describe, expect, test } from 'vitest';
import { parseBls } from '@/scripts/collect/bls';
import { parseCoinMetrics } from '@/scripts/collect/coinmetrics';
import { parseEcb } from '@/scripts/collect/ecb';
import { parseGoldRows } from '@/scripts/collect/gold';
import { parseTreasuryCsv } from '@/scripts/collect/treasury';

test('Treasury CSV: reads one maturity, oldest first', () => {
  const csv = 'Date,"1 Mo","3 Mo","10 Yr"\n12/24/2026,4.35,4.46,5.04\n12/23/2026,4.35,4.46,5.03\n';
  expect(parseTreasuryCsv(csv, '3 Mo')).toEqual([['2026-12-23', 4.46], ['2026-12-24', 4.46]]);
});

test('Treasury CSV: reads the real-yield column spelled "10 YR"', () => {
  expect(parseTreasuryCsv('Date,"5 YR","10 YR"\n12/24/2026,2.70,2.87\n', '10 YR')).toEqual([['2026-12-24', 2.87]]);
});

test('Treasury CSV: skips blank cells and fails on a missing column', () => {
  expect(parseTreasuryCsv('Date,"3 Mo"\n12/24/2026,\n12/23/2026,4.46\n', '3 Mo')).toEqual([['2026-12-23', 4.46]]);
  expect(() => parseTreasuryCsv('Date,"1 Mo"\n12/24/2026,4.35\n', '3 Mo')).toThrow(/3 Mo/);
});

test('World Bank: month keys become the first of the month', () => {
  expect(parseGoldRows([['2026M10', '4105'], ['2026M11', '3821'], ['2026M12', '…']]))
    .toEqual([['2026-10-01', 4105], ['2026-11-01', 3821]]);
});

test('ECB CSV: finds date and value by header name', () => {
  const csv = 'KEY,FREQ,TIME_PERIOD,OBS_VALUE,OBS_STATUS\nK,D,2026-12-27,2.75,A\nK,D,2026-12-28,2.75,A\n';
  expect(parseEcb(csv)).toEqual([['2026-12-27', 2.75], ['2026-12-28', 2.75]]);
});

describe('BLS', () => {
  const body = (data: unknown[]) => ({ status: 'REQUEST_SUCCEEDED', Results: { series: [{ seriesID: 'CUUR0000SA0', data }] } });
  test('reads months, skips "-" and the annual average', () => {
    expect(parseBls(body([
      { year: '2026', period: 'M13', value: '330.000' },
      { year: '2026', period: 'M11', value: '336.040' },
      { year: '2025', period: 'M10', value: '-' },
    ]))).toEqual([['2026-11-01', 336.04]]);
  });
  test('fails when BLS refuses the request', () => {
    expect(() => parseBls({ status: 'REQUEST_NOT_PROCESSED', message: ['limit'] })).toThrow(/limit/);
  });
});

test('Coin Metrics: one list per metric, missing values skipped', () => {
  expect(parseCoinMetrics([
    { time: '2026-12-23T00:00:00.000000000Z', PriceUSD: '46998.79', TxCnt: null },
    { time: '2026-12-24T00:00:00.000000000Z', PriceUSD: '49214.1', TxCnt: '500' },
  ], ['PriceUSD', 'TxCnt'])).toEqual({
    PriceUSD: [['2026-12-23', 46998.79], ['2026-12-24', 49214.1]],
    TxCnt: [['2026-12-24', 500]],
  });
});
