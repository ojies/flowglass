import { strFromU8, unzipSync } from 'fflate';
import type { Point } from '@/lib/types';
import { get } from './http';
import { series, type Collector } from './runner';

export function parseM2(xml: string): Point[] {
  const block = /<kf:Series [^>]*SERIES_NAME="M2\.M"[^>]*UNIT_MULT="([^"]+)"[^>]*>([\s\S]*?)<\/kf:Series>/.exec(xml);
  if (!block) throw new Error('series M2.M not found');
  const scale = Number(block[1]);
  return [...block[2]!.matchAll(/OBS_STATUS="A" OBS_VALUE="([^"]+)" TIME_PERIOD="(\d{4}-\d{2})/g)]
    .map((m): Point => [`${m[2]}-01`, Number(m[1]) * scale]);
}

export const m2: Collector = {
  id: 'm2',
  collect: async (fetch) => {
    const zip = await get(fetch, 'https://www.federalreserve.gov/datadownload/Output.aspx?rel=H6&filetype=zip');
    const file = unzipSync(new Uint8Array(await zip.arrayBuffer()), { filter: (f) => f.name === 'H6_data.xml' })['H6_data.xml'];
    if (!file) throw new Error('H6_data.xml not found');
    return [series({
      id: 'm2', label: 'US money supply (M2)', unit: 'usd', frequency: 'M',
      source: { name: 'US Federal Reserve, H.6', url: 'https://www.federalreserve.gov/releases/h6/', licence: 'US public domain' },
    }, parseM2(strFromU8(file)))];
  },
};
