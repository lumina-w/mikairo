import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';

export interface ChartTable {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}

/**
 * Chart frame with a visible title and the accessible alternative: a data
 * table toggled with "Ver como tabla" (Data viz). The chart itself is
 * aria-hidden.
 */
export function ChartCard({
  title,
  subtitle,
  table,
  children,
  interactive = false,
  wide = false,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  table: ChartTable;
  children: ReactNode;
  /**
   * The chart is accessible on its own (e.g. the keyboard heatmap with a label
   * per cell): it is not hidden and its table renders only on demand.
   */
  interactive?: boolean;
  wide?: boolean;
  className?: string;
}) {
  const { t } = useTranslation('common');
  const [asTable, setAsTable] = useState(false);
  const tableId = useId();
  return (
    <section
      className={`flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface p-4 ${wide ? 'lg:col-span-2' : ''} ${className ?? ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-md font-semibold text-ink">{title}</h2>
          {subtitle ? <p className="text-xs text-ink-2">{subtitle}</p> : null}
        </div>
        <Button
          variant="ghost"
          size={40}
          aria-expanded={asTable}
          aria-controls={tableId}
          onClick={() => setAsTable((v) => !v)}
        >
          {asTable ? t('actions.viewAsChart', { defaultValue: title }) : t('actions.viewAsTable')}
        </Button>
      </div>
      {asTable ? null : interactive ? children : <div aria-hidden="true">{children}</div>}
      {interactive && !asTable ? null : (
        <div id={tableId} className={asTable ? 'relative overflow-x-auto' : 'sr-only'}>
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{table.caption}</caption>
            <thead>
              <tr className="border-b border-border text-xs text-ink-2">
                {table.columns.map((column) => (
                  <th key={column} scope="col" className="py-2 pr-3 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  {row.map((cell, j) =>
                    j === 0 ? (
                      <th key={j} scope="row" className="py-2 pr-3 font-medium text-ink">
                        {cell}
                      </th>
                    ) : (
                      <td key={j} className="py-2 pr-3 text-ink-2 tabular-nums">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
