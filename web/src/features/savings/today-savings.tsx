import { Button, ListRow } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MovementSheet } from '@/features/savings/movement-sheet';
import type { MovementTarget } from '@/features/savings/movement-target';
import { formatMoney } from '@/features/savings/savings-text';
import { TodaySection } from '@/features/today/today-section';
import type { SavingsClock, TodaySaving } from '@/features/savings/use-savings';
import { db } from '@/shared/offline/db';

/**
 * Every savings plan that runs, under the tasks of Today, with what its period still asks for
 * (flow 24, step 3, and flow 27, decision 10): the nearest date first, by objective when there are
 * several.
 * The day's counter does not include them.
 */
export function TodaySavings({
  savings,
  clock,
}: {
  savings: readonly TodaySaving[];
  clock: SavingsClock;
}) {
  const { t, i18n } = useTranslation('savings');
  const [target, setTarget] = useState<MovementTarget>();
  const starts = useLiveQuery(
    async () => new Map((await db.savings_plans.toArray()).map((row) => [row.id, row.first_day])),
    [],
  );
  // A plan with nothing due goes last.
  const dueOf = (line: TodaySaving) => line.due_on ?? '9999';
  const sorted = [...savings].sort(
    (a, b) => dueOf(a).localeCompare(dueOf(b)) || a.name.localeCompare(b.name, i18n.language),
  );
  const objectives = [...new Set(sorted.map((line) => line.objective))];
  const money = (line: TodaySaving, value: number) =>
    formatMoney(value, line.currency, i18n.language);
  const figure = (line: TodaySaving) =>
    t('figure', { saved: money(line, line.saved), total: money(line, line.total) });
  const row = (line: TodaySaving, description: string) => (
    <ListRow
      key={line.plan}
      as="li"
      icon={Wallet}
      title={
        line.amount > 0
          ? t('today.line', { name: line.name, amount: money(line, line.amount) })
          : line.name
      }
      description={description}
      control="button"
      action={
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={Plus}
          aria-label={t('contributeTo', { name: line.name })}
          onClick={() =>
            setTarget({
              plan: line.plan,
              name: line.name,
              currency: line.currency,
              suggested: line.amount,
              firstDay:
                starts?.get(line.plan) ??
                [line.due_on ?? clock.today, clock.today].sort()[0] ??
                clock.today,
              lastDay: clock.today,
            })
          }
        >
          {t('contribute')}
        </Button>
      }
    />
  );
  return (
    <>
      {savings.length > 0 ? (
        <TodaySection
          id="savings"
          title={t('title')}
          gap={1}
          groups={
            objectives.length > 1
              ? objectives.map((id) => {
                  const lines = sorted.filter((line) => line.objective === id);
                  return {
                    key: id,
                    path: [{ label: lines[0]?.objective_title ?? '' }],
                    items: lines.map((line) => row(line, figure(line))),
                  };
                })
              : [
                  {
                    key: 'all',
                    items: sorted.map((line) =>
                      row(
                        line,
                        t('today.detail', {
                          objective: line.objective_title,
                          figure: figure(line),
                        }),
                      ),
                    ),
                  },
                ]
          }
        />
      ) : null}
      {/* Outside the group: recording the last contribution takes the group away. */}
      {target ? (
        <MovementSheet target={target} clock={clock} onClose={() => setTarget(undefined)} />
      ) : null}
    </>
  );
}
