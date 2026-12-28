import type { Point } from '@/lib/types';
import { column, csvRows } from './csv';
import { getText, START_YEAR } from './http';
import { series, type Collector } from './runner';

export function parseEcb(csv: string): Point[] {
  const { header, rows } = csvRows(csv);
  const d = column(header, 'TIME_PERIOD'), v = column(header, 'OBS_VALUE');
  return rows.filter((r) => r[v] && Number.isFinite(Number(r[v]))).map((r): Point => [r[d]!, Number(r[v])]);
}
const url = (key: string) =>
  `https://data-api.ecb.europa.eu/service/data/${key}?startPeriod=${START_YEAR}-01-01&detail=dataonly&format=csvdata`;
const source = { name: 'European Central Bank', url: 'https://data.ecb.europa.eu', licence: 'Free reuse with credit to the ECB' };

export const ecb: Collector = {
  id: 'ecb',
  collect: async (fetch) => [
    series({ id: 'ecb-deposit', label: 'ECB deposit rate', unit: 'pct', frequency: 'D', source },
      parseEcb(await getText(fetch, url('FM/D.U2.EUR.4F.KR.DFR.LEV')))),
    series({ id: 'eurusd', label: 'US dollars per euro', unit: 'usd', frequency: 'D', source },
      parseEcb(await getText(fetch, url('EXR/D.USD.EUR.SP00.A')))),
  ],
};
