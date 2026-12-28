import { z } from 'zod';
import type { Point, Unit } from '@/lib/types';
import { getJson, START_YEAR } from './http';
import { series, type Collector } from './runner';

type Row = Record<string, string | null | undefined>;
export function parseCoinMetrics<M extends string>(rows: Row[], metrics: M[]): Record<M, Point[]> {
  return Object.fromEntries(metrics.map((m) => [m, rows
    .filter((r) => r[m] != null && Number.isFinite(Number(r[m])))
    .map((r): Point => [r.time!.slice(0, 10), Number(r[m])])])) as Record<M, Point[]>;
}

const METRICS: Record<string, [id: string, label: string, unit: Unit]> = {
  PriceUSD: ['btc-price', 'Bitcoin price', 'usd'],
  SplyCur: ['btc-supply', 'Bitcoin supply', 'btc'],
  IssTotNtv: ['btc-issued', 'New bitcoin per day', 'btc'],
  FeeTotNtv: ['btc-fees', 'Fees paid per day', 'btc'],
  TxCnt: ['btc-tx', 'Transactions per day', 'count'],
  AdrActCnt: ['btc-addresses', 'Active addresses per day', 'count'],
  SplyExNtv: ['btc-exchange', 'Bitcoin on exchanges', 'btc'],
};
const page = z.object({ data: z.array(z.record(z.string(), z.string().nullable())), next_page_url: z.string().optional() });

export const coinmetrics: Collector = {
  id: 'coinmetrics',
  collect: async (fetch) => {
    const metrics = Object.keys(METRICS);
    let url: string | undefined = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc'
      + `&metrics=${metrics.join(',')}&frequency=1d&page_size=10000&start_time=${START_YEAR}-01-01&paging_from=start`;
    const rows: Row[] = [];
    while (url) {
      const body = page.parse(await getJson(fetch, url));
      rows.push(...body.data);
      url = body.next_page_url;
    }
    const parsed = parseCoinMetrics(rows, metrics);
    return metrics.map((m) => {
      const [id, label, unit] = METRICS[m]!;
      return series({
        id, label, unit, frequency: 'D',
        source: { name: 'Coin Metrics', url: 'https://coinmetrics.io/community-network-data/', licence: 'CC BY-NC 4.0' },
      }, parsed[m]!);
    });
  },
};
