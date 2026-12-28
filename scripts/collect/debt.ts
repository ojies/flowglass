import { z } from 'zod';
import type { Point } from '@/lib/types';
import { getJson, START_YEAR } from './http';
import { series, type Collector } from './runner';

const page = z.object({
  data: z.array(z.object({ record_date: z.string(), tot_pub_debt_out_amt: z.string() })),
  meta: z.object({ 'total-pages': z.number() }),
});
export const debt: Collector = {
  id: 'debt',
  collect: async (fetch) => {
    const points: Point[] = [];
    for (let n = 1, total = 1; n <= total; n++) {
      const body = page.parse(await getJson(fetch, 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny'
        + `?fields=record_date,tot_pub_debt_out_amt&filter=record_date:gte:${START_YEAR}-01-01&sort=record_date&page[size]=5000&page[number]=${n}`));
      total = body.meta['total-pages'];
      points.push(...body.data.map((r): Point => [r.record_date, Number(r.tot_pub_debt_out_amt)]));
    }
    return [series({
      id: 'us-debt', label: 'US federal debt', unit: 'usd', frequency: 'D',
      source: { name: 'US Treasury Fiscal Data', url: 'https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/', licence: 'US public domain' },
    }, points)];
  },
};
