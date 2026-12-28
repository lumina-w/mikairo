import { Button, ListRow, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MovementSheet } from '@/features/savings/movement-sheet';
import type { MovementTarget } from '@/features/savings/movement-target';
import { formatMoney } from '@/features/savings/savings-text';
import type { SavingsClock, TodaySaving } from '@/features/savings/use-savings';
import { db } from '@/shared/offline/db';

/**
 * Every savings plan that runs, under the tasks of Today, with what its period still asks for
 * (flow 24, step 3, and flow 27, decision 10). The day's counter does not include them.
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
  return (
    <>
      {savings.length > 0 ? (
        <Stack as="section" gap={3} aria-labelledby="today-savings">
          <Text as="h2" id="today-savings" variant="heading2">
            {t('title')}
          </Text>
          <Stack as="ul" gap={1}>
            {savings.map((line) => {
              const money = (value: number) => formatMoney(value, line.currency, i18n.language);
              return (
                <ListRow
                  key={line.plan}
                  as="li"
                  divider
                  icon={Wallet}
                  title={
                    line.amount > 0
                      ? t('today.line', { name: line.name, amount: money(line.amount) })
                      : line.name
                  }
                  description={t('today.detail', {
                    objective: line.objective_title,
                    figure: t('figure', { saved: money(line.saved), total: money(line.total) }),
                  })}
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
            })}
          </Stack>
        </Stack>
      ) : null}
      {target ? (
        <MovementSheet target={target} clock={clock} onClose={() => setTarget(undefined)} />
      ) : null}
    </>
  );
}
