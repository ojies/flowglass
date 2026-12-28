import { strFromU8, unzipSync } from 'fflate';
import type { Point } from '@/lib/types';
import { get, getText } from './http';
import { series, type Collector } from './runner';

export function parseGoldRows(rows: [string, string | undefined][]): Point[] {
  return rows
    .filter(([m, v]) => /^\d{4}M\d{2}$/.test(m) && v !== undefined && v !== '' && Number.isFinite(Number(v)))
    .map(([m, v]): Point => [`${m.slice(0, 4)}-${m.slice(5)}-01`, Number(v)]);
}

const unescape = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Reads the column headed "Gold" from the sheet named "Monthly Prices". */
export function goldFromWorkbook(bytes: Uint8Array): [string, string | undefined][] {
  const files = unzipSync(bytes);
  const text = (p: string) => { const f = files[p]; if (!f) throw new Error(`workbook lacks ${p}`); return strFromU8(f); };
  const strings = [...text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => unescape([...m[1]!.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  const rel = /<sheet [^>]*name="Monthly Prices"[^>]*r:id="([^"]+)"/.exec(text('xl/workbook.xml'))?.[1];
  const target = [...text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship [^>]*>/g)]
    .map((m) => m[0]).find((r) => r.includes(`Id="${rel}"`))?.match(/Target="([^"]+)"/)?.[1];
  if (!target) throw new Error('sheet "Monthly Prices" not found');
  let col: string | undefined;
  const out: [string, string | undefined][] = [];
  for (const row of text(`xl/${target.replace(/^\/?(xl\/)?/, '')}`).matchAll(/<row [\s\S]*?<\/row>/g)) {
    const cells = new Map<string, string>();
    for (const c of row[0].matchAll(/<c r="([A-Z]+)\d+"([^>]*)>[\s\S]*?<v>([\s\S]*?)<\/v>/g)) {
      cells.set(c[1]!, c[2]!.includes('t="s"') ? strings[Number(c[3])] ?? '' : c[3]!);
    }
    for (const [k, v] of cells) if (v.trim() === 'Gold') col = k;
    if (col && cells.has('A')) out.push([cells.get('A')!, cells.get(col)]);
  }
  if (!col) throw new Error('column "Gold" not found');
  return out;
}

const PAGE = 'https://www.worldbank.org/en/research/commodity-markets';
export const gold: Collector = {
  id: 'gold',
  collect: async (fetch) => {
    // The file's address changes with each release, so it is read from the page.
    const href = /https:\/\/thedocs\.worldbank\.org\/[^"]*CMO-Historical-Data-Monthly\.xlsx/.exec(await getText(fetch, PAGE))?.[0];
    if (!href) throw new Error('World Bank monthly file link not found');
    const rows = goldFromWorkbook(new Uint8Array(await (await get(fetch, href)).arrayBuffer()));
    return [series({
      id: 'gold', label: 'Gold, dollars per troy ounce', unit: 'usd', frequency: 'M',
      source: { name: 'World Bank Commodity Markets', url: PAGE, licence: 'CC BY 4.0' },
    }, parseGoldRows(rows))];
  },
};
