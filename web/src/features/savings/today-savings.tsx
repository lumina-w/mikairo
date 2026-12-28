import { Button, ListRow } from '@mikairo/ui';
import { Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MovementSheet } from '@/features/savings/movement-sheet';
import type { MovementTarget } from '@/features/savings/movement-target';
import { formatMoney } from '@/features/savings/savings-text';
import { TodaySection } from '@/features/today/today-section';
import type { SavingsClock, TodayContribution } from '@/features/savings/use-savings';

/**
 * What the savings plans still ask for in their period, under the tasks of Today (flow 24, step 3):
 * the nearest date first, by objective when there are several.
 * The day's counter does not include them.
 */
export function TodaySavings({
  contributions,
  clock,
}: {
  contributions: readonly TodayContribution[];
  clock: SavingsClock;
}) {
  const { t, i18n } = useTranslation('savings');
  const [target, setTarget] = useState<MovementTarget>();
  const sorted = [...contributions].sort(
    (a, b) => a.due_on.localeCompare(b.due_on) || a.name.localeCompare(b.name, i18n.language),
  );
  const objectives = [...new Set(sorted.map((line) => line.objective))];
  const row = (line: TodayContribution, description?: string) => (
    <ListRow
      key={line.plan}
      as="li"
      icon={Wallet}
      title={t('today.line', {
        name: line.name,
        amount: formatMoney(line.amount, line.currency, i18n.language),
      })}
      {...(description ? { description } : {})}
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
              firstDay: line.due_on < clock.today ? line.due_on : clock.today,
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
      {contributions.length > 0 ? (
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
                    path: [lines[0]?.objective_title ?? ''],
                    items: lines.map((line) => row(line)),
                  };
                })
              : [{ key: 'all', items: sorted.map((line) => row(line, line.objective_title)) }]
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
