import type { ReactNode } from 'react';
import { SaveCsv } from '../SaveCsv';

export type Source = { name: string; url: string; licence?: string };
export type Table = { head: string[]; rows: (string | number)[][] };

export function Frame({ question, answer, source, asOf, estimated, note, table, lead, children }: {
  question: string; answer?: string; source: Source[]; asOf: string; estimated?: boolean; note?: string;
  table: Table; lead?: boolean; children: ReactNode;
}) {
  const Heading = lead ? 'h1' : 'h2';
  return (
    <section className={lead ? 'frame lead' : 'frame'}>
      <Heading>{question}</Heading>
      {answer && <p className="answer">{answer}</p>}
      <div className="panel">{children}</div>
      {note && <p className="note">{note}</p>}
      <p className="source">
        Data to {asOf}, from {source.map((s, i) => (
          <span key={s.name}>{i > 0 && (i === source.length - 1 ? ' and ' : ', ')}<a href={s.url}>{s.name}</a></span>
        ))}.{estimated && ' Some values are estimated.'}
      </p>
      <details>
        <summary>See the numbers</summary>
        <SaveCsv name={question.toLowerCase().replace(/[^a-z0-9$]+/g, '-').replace(/^-|-$/g, '')} />
        <div className="table" tabIndex={0} role="region" aria-label={`Numbers behind: ${question}`}>
          <table>
            <thead><tr>{table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
