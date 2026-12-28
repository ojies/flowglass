import type { Point } from '@/lib/types';
import { column, csvRows } from './csv';
import { getText, START_YEAR, type Fetch } from './http';
import { series, type Collector } from './runner';

export function parseTreasuryCsv(csv: string, maturity: string): Point[] {
  const { header, rows } = csvRows(csv);
  const d = column(header, 'Date'), v = column(header, maturity);
  return rows
    .filter((r) => r[v] && Number.isFinite(Number(r[v])))
    .map((r): Point => {
      const [m, day, y] = r[d]!.split('/');
      return [`${y}-${m}-${day}`, Number(r[v])];
    })
    .sort((a, b) => a[0].localeCompare(b[0]));
}

const BASE = 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates';
async function allYears(fetch: Fetch, type: string, maturity: string): Promise<Point[]> {
  const out: Point[] = [];
  for (let y = START_YEAR; y <= new Date().getUTCFullYear(); y++) {
    const csv = await getText(fetch, `${BASE}/daily-treasury-rates.csv/${y}/all?_format=csv&field_tdr_date_value=${y}&type=${type}`);
    // Early January has a header and no rows, or an empty body.
    if (csv.trim()) out.push(...parseTreasuryCsv(csv, maturity));
  }
  return out;
}
const source = { name: 'US Treasury', url: `${BASE}/TextView`, licence: 'US public domain' };

export const treasury: Collector = {
  id: 'treasury',
  collect: async (fetch) => [
    series({ id: 'tbill-3m', label: '3-month Treasury bill', unit: 'pct', frequency: 'D', source },
      await allYears(fetch, 'daily_treasury_yield_curve', '3 Mo')),
    series({ id: 'real-10y', label: '10-year Treasury yield after expected inflation', unit: 'pct', frequency: 'D', source },
      await allYears(fetch, 'daily_treasury_real_yield_curve', '10 YR')),
  ],
};
