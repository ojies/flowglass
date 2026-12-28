export type ValueUnit = 'usd' | 'price' | 'btc' | 'pct' | 'share' | 'count' | 'ratio' | 'hundred' | 'ounces';

const compact = (v: number, digits: number) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: digits }).format(v);
const plain = (v: number, digits = 0) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(v);

/** `pct` values are already in percent; `share` values are fractions. */
export function format(unit: ValueUnit, value: number, short = false): string {
  const sign = value < 0 ? '−' : '', v = Math.abs(value);
  switch (unit) {
    case 'usd': return `${sign}$${v >= 1e4 ? compact(v, short ? 0 : 2).replace('K', 'k') : plain(v, v < 10 ? 2 : 0)}`;
    case 'price': return `${sign}$${v >= 1e4 && short ? compact(v, 0).replace('K', 'k') : plain(v, v < 10 ? 2 : 0)}`;
    case 'hundred': return `${sign}$${v >= 1e4 && short ? compact(v, 0).replace('K', 'k') : plain(v, v < 10 ? 2 : 0)}`;
    case 'btc': return `${sign}${short && v >= 1e4 ? compact(v, 1).replace('K', 'k') : plain(v, v < 100 ? 2 : 0)}${short ? '' : ' BTC'}`;
    case 'pct': return `${sign}${plain(v, short ? 1 : 2)}%`;
    case 'share': return `${sign}${plain(v * 100, 1)}%`;
    case 'count': return `${sign}${v >= 1e4 ? compact(v, short ? 1 : 2).replace('K', 'k') : plain(v, 1)}`;
    case 'ounces': return `${sign}${plain(v, v < 10 ? 2 : 1)}${short ? '' : ' oz'}`;
    case 'ratio': return `${sign}${plain(v, 2)}×`;
  }
}
export const signed = (unit: ValueUnit, v: number) => (v > 0 ? '+' : '') + format(unit, v);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
export const monthYear = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
