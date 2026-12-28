'use client';

/** Builds the file from the table beside the button, so it holds exactly what the reader sees. */
export function SaveCsv({ name }: { name: string }) {
  return (
    <button type="button" className="save" onClick={(e) => {
      const table = e.currentTarget.closest('details')?.querySelector('table');
      if (!table) return;
      const cell = (c: Element) => `"${(c.textContent ?? '').replaceAll('−', '-').replaceAll('"', '""')}"`;
      const csv = [...table.rows].map((r) => [...r.cells].map(cell).join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` });
      link.click();
      URL.revokeObjectURL(url);
    }}>Save as CSV</button>
  );
}
