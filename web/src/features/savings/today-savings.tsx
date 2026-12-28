import { Button, ListRow, Stack, Text } from '@mikairo/ui';
import { Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MovementSheet } from '@/features/savings/movement-sheet';
import type { MovementTarget } from '@/features/savings/movement-target';
import { formatMoney } from '@/features/savings/savings-text';
import type { SavingsClock, TodayContribution } from '@/features/savings/use-savings';

/**
 * What the savings plans still ask for in their period, under the tasks of Today (flow 24, step 3).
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
  return (
    <>
      {contributions.length > 0 ? (
        <Stack as="section" gap={3} aria-labelledby="today-savings">
          <Text as="h2" id="today-savings" variant="heading2">
            {t('title')}
          </Text>
          <Stack as="ul" gap={1}>
            {contributions.map((line) => (
              <ListRow
                key={line.plan}
                as="li"
                divider
                icon={Wallet}
                title={t('today.line', {
                  name: line.name,
                  amount: formatMoney(line.amount, line.currency, i18n.language),
                })}
                description={line.objective_title}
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
            ))}
          </Stack>
        </Stack>
      ) : null}
      {/* Outside the group: recording the last contribution takes the group away. */}
      {target ? (
        <MovementSheet target={target} clock={clock} onClose={() => setTarget(undefined)} />
      ) : null}
    </>
  );
}
