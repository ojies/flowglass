const ENDS = ['03-31', '06-30', '09-30', '12-31'];

export const quarterEnd = (q: string) => `${q.slice(0, 4)}-${ENDS[Number(q[5]) - 1]}`;
export const previousQuarter = (q: string) =>
  q[5] === '1' ? `${Number(q.slice(0, 4)) - 1}Q4` : `${q.slice(0, 5)}${Number(q[5]) - 1}`;
/** The quarter a date closes, or null when it is not a quarter end. */
export function quarterOf(date: string): string | null {
  const i = ENDS.indexOf(date.slice(5));
  return i < 0 ? null : `${date.slice(0, 4)}Q${i + 1}`;
}
export const quarterContaining = (date: string) => `${date.slice(0, 4)}Q${Math.ceil(Number(date.slice(5, 7)) / 3)}`;
export const quarterLabel = (q: string) => `${q.slice(0, 4)} Q${q[5]}`;
