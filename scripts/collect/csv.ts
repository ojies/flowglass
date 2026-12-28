/** Government CSVs here never contain commas inside quotes. */
export function csvRows(text: string): { header: string[]; rows: string[][] } {
  const lines = text.trim().split(/\r?\n/).map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
  return { header: lines[0] ?? [], rows: lines.slice(1) };
}
export function column(header: string[], name: string): number {
  const i = header.indexOf(name);
  if (i < 0) throw new Error(`column "${name}" not found`);
  return i;
}
