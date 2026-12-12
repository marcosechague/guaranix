import { useId, useState } from 'react';

export interface ChartTableProps {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  labels: { show: string; hide: string };
}

/** Every chart's numbers as a plain table, one tap away, for screen readers and exact figures. */
export function ChartTable({ caption, headers, rows, labels }: ChartTableProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="min-h-touch self-start text-xs font-semibold text-text-secondary underline-offset-4 hover:text-text hover:underline"
      >
        {open ? labels.hide : labels.show}
      </button>
      {open ? (
        <div id={id} className="max-h-72 overflow-auto rounded-md border border-border">
          <table className="w-full text-left text-xs tabular-nums">
            <caption className="sr-only">{caption}</caption>
            <thead className="sticky top-0 bg-surface-sunken text-text-secondary">
              <tr>
                {headers.map((header) => (
                  <th key={header} scope="col" className="px-3 py-2 font-semibold">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-divider">
                  {row.map((cell, column) => (
                    <td key={column} className="px-3 py-1.5 text-text-soft">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
