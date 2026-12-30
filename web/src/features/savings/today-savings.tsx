import { Button, type ButtonDisabledProps, ListRow } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAreaName } from '@/features/categories/use-area-name';
import { MovementSheet } from '@/features/savings/movement-sheet';
import type { MovementTarget } from '@/features/savings/movement-target';
import { SavingDetailDialog } from '@/features/savings/saving-detail-dialog';
import { formatMoney } from '@/features/savings/savings-text';
import { countUpToDate, groupTodaySavings } from '@/features/savings/today-saving-groups';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import { TodayGroupedSection } from '@/features/today/today-section';
import type { SavingsClock, TodaySaving } from '@/features/savings/use-savings';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { db } from '@/shared/offline/db';

/**
 * Every savings plan that runs, under the tasks of Today, with what its period still asks for
 * (flow 24, step 3, and flow 27, decision 10), by area, which opens and closes, and
 * objective, the nearest date first. The title counts the ones that ask for nothing by today. The day's counter does not include them.
 */
export function TodaySavings({
  savings,
  clock,
  when = 'today',
}: {
  savings: readonly TodaySaving[];
  clock: SavingsClock;
  /** Only today takes money; on another day the button shows disabled, with the reason (R1). */
  when?: DayOnScreen;
}) {
  const { t, i18n } = useTranslation(['savings', 'today']);
  const areaName = useAreaName();
  const [target, setTarget] = useState<MovementTarget>();
  const [openId, setOpenId] = useState<string>();
  const detail = savings.find(({ plan }) => plan === openId);
  const starts = useLiveQuery(
    async () => new Map((await db.savings_plans.toArray()).map((row) => [row.id, row.first_day])),
    [],
  );
  const closedReason = when === 'today' ? undefined : t(`today:otherDay.${when}`);
  const gate: ButtonDisabledProps = closedReason
    ? { disabled: true, disabledReason: closedReason }
    : {};
  const contribute = (line: TodaySaving) =>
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
    });
  const money = (line: TodaySaving, value: number) =>
    formatMoney(value, line.currency, i18n.language);
  const figure = (line: TodaySaving) =>
    t('figure', { saved: money(line, line.saved), total: money(line, line.total) });
  const row = (line: TodaySaving) => (
    <ListRow
      key={line.plan}
      as="li"
      icon={Wallet}
      title={
        line.amount > 0
          ? t('today.line', { name: line.name, amount: money(line, line.amount) })
          : line.name
      }
      onTitleClick={() => setOpenId(line.plan)}
      titleHint={t('today:detail.open')}
      description={figure(line)}
      control="button"
      action={
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={Plus}
          aria-label={t('contributeTo', { name: line.name })}
          {...gate}
          onClick={() => contribute(line)}
        >
          {t('contribute')}
        </Button>
      }
    />
  );
  return (
    <>
      {savings.length > 0 ? (
        <TodayGroupedSection
          id="savings"
          day={clock.today}
          title={t('title')}
          progress={t('today.progress', countUpToDate(savings, clock.today))}
          gap={1}
          groups={groupTodaySavings(savings, {
            today: clock.today,
            areaName,
            locale: i18n.language,
          }).map(({ key, name, done, total, objectives }) => ({
            key,
            ...(name ? { label: name, link: <Link to={visionAreaPath(key)} /> } : {}),
            done,
            total,
            subgroups: objectives.map((objective) => ({
              key: objective.key,
              heading: {
                label: objective.title,
                link: <Link to={`/vision/objectives/${objective.key}`} />,
              },
              items: objective.plans.map(row),
            })),
          }))}
        />
      ) : null}
      {detail ? (
        <SavingDetailDialog
          saving={detail}
          clock={clock}
          closedReason={closedReason}
          onContribute={() => contribute(detail)}
          onClose={() => setOpenId(undefined)}
        />
      ) : null}
      {/* Outside the group: recording the last contribution takes the group away. */}
      {target ? (
        <MovementSheet target={target} clock={clock} onClose={() => setTarget(undefined)} />
      ) : null}
    </>
  );
}
