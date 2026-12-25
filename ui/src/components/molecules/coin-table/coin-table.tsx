import { useId } from 'react';
import { CoinAmount } from '@/components/atoms/coin-amount/coin-amount';
import { cn } from '@/lib/cn';

/** The result of a closed period, one column each, in this order. */
export type CoinTableResult = 'minimum' | 'partial' | 'target' | 'failed';

/** The columns of the table, in the order they show. */
export const coinTableResults: readonly CoinTableResult[] = [
  'minimum',
  'partial',
  'target',
  'failed',
];

export interface CoinTableRow {
  /**
   * The coins of each result for this row, as `habit_coins.<frequency>` of `GET /wallet` gives
   * them: positive when earned, negative when taken, such as `{ minimum: 2, partial: 4, target: 6,
   * failed: -4 }`.
   */
  coins: Record<CoinTableResult, number>;
  /** Unique among the rows; the React key of the row, such as the frequency `daily`. */
  id: string;
  /** The header of the row, such as "Daily", passed by the product in its language. */
  label: string;
}

/** Every text of the CoinTable, passed by the product in its language. */
export interface CoinTableLabels {
  /** Names each amount, such as `(6) => "6 coins earned"` and `(-4) => "4 coins taken"`. */
  amount: (coins: number) => string;
  /** The header of the column of a failed period, such as "Failed". */
  failed: string;
  /** The header of the column of row names, such as "Frequency". */
  frequency: string;
  /** The header of the column of the minimum met, such as "Minimum". */
  minimum: string;
  /** The header of the column of a partial result, such as "Partial". */
  partial: string;
  /** The header of the column of the target met, such as "Target". */
  target: string;
}

export interface CoinTableProps {
  /**
   * Names the table and its scroll region, read and not shown, such as "Coins by frequency and
   * result"; a heading above the table says what it is to everyone.
   */
  caption: string;
  /** Extra classes for layout, such as a margin; never a colour or a size. */
  className?: string;
  /** Every text of the table, passed by the product in its language. */
  labels: CoinTableLabels;
  /** The BCP 47 locale that formats the numbers, such as `es-CO`; the browser's by default. */
  locale?: string;
  /** One row per frequency, in the order they show, such as daily to quarterly. */
  rows: CoinTableRow[];
}

const stickyCell = 'sticky start-0 z-1 bg-surface';

/**
 * The shop's "How to earn" table: a real table whose rows are the frequencies of a habit and whose
 * columns are the results of a closed period (minimum, partial, target, failed), each cell a
 * signed CoinAmount. On a narrow container it scrolls sideways inside its own region, never the
 * page, and the row headers stay in place.
 */
export function CoinTable({ caption, className, labels, locale, rows }: CoinTableProps) {
  const captionId = useId();
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      // Focusable so a keyboard can scroll the table sideways on a narrow container.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={cn(
        'relative w-full min-w-0 overflow-x-auto scrollbar-brand rounded-control focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        className,
      )}
    >
      <table className="w-full min-w-max border-collapse">
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              className={cn(
                stickyCell,
                'pe-4 pb-2 text-start text-caption font-(weight:--mk-font-weight-semibold) text-fg-muted',
              )}
            >
              {labels.frequency}
            </th>
            {coinTableResults.map((result) => (
              <th
                key={result}
                scope="col"
                className="ps-4 pb-2 text-end text-caption font-(weight:--mk-font-weight-semibold) text-fg-muted"
              >
                {labels[result]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border">
              <th
                scope="row"
                className={cn(
                  stickyCell,
                  'py-2.5 pe-4 text-start text-sm font-(weight:--mk-font-weight-medium) text-fg',
                )}
              >
                {row.label}
              </th>
              {coinTableResults.map((result) => (
                <td key={result} className="py-2.5 ps-4 text-end">
                  <CoinAmount
                    amount={row.coins[result]}
                    label={labels.amount(row.coins[result])}
                    locale={locale}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
