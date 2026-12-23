import { Button, HabitCard, type HabitCardProgress, type HabitCardStatus } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import { PencilLine, Play, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { TodayHabit } from '@/features/today/use-today';
import { areaColor } from '@/shared/ui/atoms/category-colors';

const STREAK_UNITS = {
  day: 'days',
  week: 'weeks',
  biweekly: 'weeks',
  month: 'months',
  quarter: 'months',
} as const;

/** Where the habit stands today: the period's target, then its minimum, then any log today. */
function cardStatus(item: TodayHabit): HabitCardStatus {
  if (item.period.met_target) return 'goal-met';
  if (item.period.met_minimum) return 'min-met';
  return item.today.total_value > 0 ? 'in-progress' : 'pending';
}

/** The bar against the minimum and the target; a habit to quit fills it up to its limit. */
function progressOf(item: TodayHabit, t: TFunction, locale: string): HabitCardProgress {
  const { habit, period } = item;
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  if (habit.kind === 'negative') {
    return {
      value: period.total_value,
      max: Math.max(period.minimum, 1),
      summary: t('card.progressQuit', {
        total: amount(period.total_value),
        limit: amount(period.minimum),
      }),
      valueText: t('card.progressQuitText', {
        total: amount(period.total_value),
        limit: amount(period.minimum),
      }),
    };
  }
  const max = Math.max(period.target, period.minimum, 1);
  return {
    value: period.total_value,
    max,
    ...(period.minimum > 0 && period.minimum < max ? { minimum: period.minimum } : {}),
    summary: t('card.progress', {
      total: amount(period.total_value),
      minimum: amount(period.minimum),
      target: amount(period.target),
    }),
    valueText: t('card.progressText', {
      total: amount(period.total_value),
      minimum: amount(period.minimum),
      target: amount(period.target),
    }),
  };
}

/** One Today habit on a HabitCard (flow 08): how it logs depends on its unit and link. */
export function TodayHabitCard({
  item,
  meta,
  notSynced,
  onToggle,
  onServing,
  onOpenSheet,
}: {
  item: TodayHabit;
  meta: string;
  notSynced: boolean;
  onToggle: (item: TodayHabit) => void;
  onServing: (item: TodayHabit) => void;
  onOpenSheet: (item: TodayHabit) => void;
}) {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const navigate = useNavigate();
  const { habit } = item;
  const status = cardStatus(item);
  const statusLabel = t(`status.${status}`);
  const calendar = habit.link_type === 'calendar';
  const yesNo = habit.unit === 'yes_no';
  const done = item.today.total_value > 0;

  const control = calendar
    ? { controlLabel: t('card.statusOf', { habit: habit.title, status: statusLabel }) }
    : yesNo
      ? {
          controlLabel: done
            ? t('card.unmark', { habit: habit.title })
            : t('card.markDone', { habit: habit.title }),
          pressed: done,
          onStatusClick: () => onToggle(item),
        }
      : {
          controlLabel: t('card.log', { habit: habit.title }),
          onStatusClick: () => onOpenSheet(item),
        };

  const serving =
    habit.repeatable && habit.serving
      ? amountText(habit.serving, habit.unit, habit.currency, t, locale)
      : null;
  const actions = calendar ? (
    <Button type="button" variant="primary" icon={Play} onClick={() => void navigate('/sessions')}>
      {t('card.startSession')}
    </Button>
  ) : yesNo ? null : (
    <>
      {serving ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Plus}
          aria-label={t('card.add', { amount: serving })}
          onClick={() => onServing(item)}
        >
          {t('card.serving', { amount: serving })}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        icon={PencilLine}
        onClick={() => onOpenSheet(item)}
      >
        {t('card.logAction')}
      </Button>
    </>
  );

  const streak = item.streak.current;
  return (
    <HabitCard
      as="li"
      headingLevel={3}
      title={habit.title}
      link={<Link to={`/habits/${habit.id}`} />}
      color={areaColor[habit.area] ?? 'slate'}
      meta={meta}
      status={status}
      statusLabel={statusLabel}
      {...control}
      {...(actions ? { actions } : {})}
      {...(yesNo ? {} : { progress: progressOf(item, t, locale) })}
      {...(streak > 0
        ? {
            streak: {
              count: streak,
              unit: STREAK_UNITS[item.period.horizon],
              label: t(`card.streak.${STREAK_UNITS[item.period.horizon]}`, { count: streak }),
            },
          }
        : {})}
      {...(item.period.at_risk ? { atRiskLabel: t('card.atRisk') } : {})}
      {...(notSynced ? { pendingSyncLabel: t('card.notSynced') } : {})}
    />
  );
}
