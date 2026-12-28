import { z } from 'zod';
import type { Point } from '@/lib/types';
import { getJson, START_YEAR } from './http';
import { series, type Collector } from './runner';

const schema = z.object({
  Results: z.object({
    series: z.array(z.object({ data: z.array(z.object({ year: z.string(), period: z.string(), value: z.string() })) })).min(1),
  }),
});
export function parseBls(body: unknown): Point[] {
  const b = body as { status?: string; message?: string[] };
  if (b.status !== 'REQUEST_SUCCEEDED') throw new Error(`BLS: ${b.message?.join(' ') || b.status}`);
  return schema.parse(body).Results.series[0]!.data
    .filter((r) => /^M(0[1-9]|1[0-2])$/.test(r.period) && Number.isFinite(Number(r.value)))
    .map((r): Point => [`${r.year}-${r.period.slice(1)}-01`, Number(r.value)])
    .sort((a, b2) => a[0].localeCompare(b2[0]));
}

export const bls: Collector = {
  id: 'bls',
  collect: async (fetch) => {
    const points: Point[] = [];
    // Without a key the API returns at most ten years per call.
    for (let y = START_YEAR; y <= new Date().getUTCFullYear(); y += 10) {
      points.push(...parseBls(await getJson(fetch,
        `https://api.bls.gov/publicAPI/v2/timeseries/data/CUUR0000SA0?startyear=${y}&endyear=${y + 9}`)));
    }
    return [series({
      id: 'cpi', label: 'US consumer prices (CPI-U)', unit: 'index', frequency: 'M',
      source: { name: 'US Bureau of Labor Statistics', url: 'https://www.bls.gov/cpi/', licence: 'US public domain' },
    }, points)];
  },
};
