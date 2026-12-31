import {
  CoinAmount,
  ListRow,
  ListSection,
  Pagination,
  SelectField,
  Stack,
  StatusPill,
  type StatusPillTone,
} from '@mikairo/ui';
import { Archive, CalendarClock, CircleCheck, CircleX, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { periodEndOf } from '@/features/goals/goal-periods';
import type { Goal } from '@/features/goals/use-goals';
import { formatLocalDate, type LocalDate, weekRuleOf } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

const PAGE_SIZE = 10;
const ALL = 'all';

const RESULTS = ['approved', 'failed', 'rescheduled', 'archived'] as const;
export type GoalResult = (typeof RESULTS)[number];

const MARKS: Record<GoalResult, { icon: LucideIcon; tone: StatusPillTone }> = {
  approved: { icon: CircleCheck, tone: 'success' },
  failed: { icon: CircleX, tone: 'danger' },
  rescheduled: { icon: CalendarClock, tone: 'info' },
  archived: { icon: Archive, tone: 'neutral' },
};

/** The period of a goal in full, such as "4 al 10 de enero" or "Diciembre de 2026". */
function useFullPeriod() {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const weekRule = weekRuleOf(useMe().data);
  return ({ horizon, period_start: start }: Pick<Goal, 'horizon' | 'period_start'>) => {
    if (horizon !== 'weekly')
      return capitalizeFirst(
        formatLocalDate(start, locale, { month: 'long', year: 'numeric' }),
        locale,
      );
    const end = periodEndOf(horizon, start, weekRule);
    const full = (date: LocalDate) =>
      formatLocalDate(date, locale, { day: 'numeric', month: 'long' });
    const day = (date: LocalDate) => formatLocalDate(date, locale, { day: 'numeric' });
    const sameMonth = start.slice(0, 7) === end.slice(0, 7);
    // The month is said once: English says it first and Spanish last.
    const first = locale.startsWith('en');
    return t('period.range', {
      start: sameMonth && !first ? day(start) : full(start),
      end: sameMonth && first ? day(end) : full(end),
    });
  };
}

/**
 * The closed goals (flow 13), as every history of the app: rows by date, newest first, with one
 * filter, ten a page. A row opens the summary of its goal.
 */
export function GoalHistory({
  goals,
  initial,
  onOpen,
}: {
  /** The goals that are over, at least one. */
  goals: readonly Goal[];
  /** The result the address asks for. */
  initial?: GoalResult | undefined;
  onOpen: (goal: Goal) => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const periodOf = useFullPeriod();
  const [result, setResult] = useState<GoalResult | undefined>(initial);
  const [asked, setAsked] = useState(1);

  const shown = goals
    .filter((goal) => !result || goal.status === result)
    .sort((a, b) => b.deadline.localeCompare(a.deadline) || a.title.localeCompare(b.title));
  const pageCount = Math.ceil(shown.length / PAGE_SIZE);
  // A goal that is restored may take the last page away.
  const page = Math.max(1, Math.min(asked, pageCount));

  return (
    <Stack gap={4}>
      <SelectField
        label={t('history.filter')}
        placeholder={t('history.all')}
        labels={{ empty: t('history.noOptions') }}
        options={[
          { value: ALL, label: t('history.all') },
          ...RESULTS.map((value) => ({ value, label: t(`history.results.${value}`) })),
        ]}
        value={result ?? ALL}
        onValueChange={(value) => {
          setResult(RESULTS.find((item) => item === value));
          setAsked(1);
        }}
      />
      <ListSection title={t('views.past')} footer={t('count', { count: shown.length })}>
        {shown.length === 0 ? (
          <ListRow as="li" title={t('history.none')} />
        ) : (
          shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((goal) => {
            const mark = goal.status === 'active' ? undefined : MARKS[goal.status];
            return (
              <ListRow
                key={goal.id}
                as="li"
                divider
                control="chevron"
                title={goal.title}
                description={`${t(`horizonGoal.${goal.horizon}`)} · ${periodOf(goal)}`}
                trailing={
                  <Stack gap={1} align="end">
                    {mark ? (
                      <StatusPill icon={mark.icon} tone={mark.tone}>
                        {t(`status.${goal.status}`)}
                      </StatusPill>
                    ) : null}
                    {goal.coins !== null ? (
                      <CoinAmount
                        amount={goal.coins}
                        locale={i18n.language}
                        label={
                          goal.coins >= 0
                            ? t('detail.coinsWon', { count: goal.coins })
                            : t('detail.coinsLost', { count: Math.abs(goal.coins) })
                        }
                      />
                    ) : null}
                  </Stack>
                }
                onClick={() => onOpen(goal)}
              />
            );
          })
        )}
      </ListSection>
      <Pagination
        label={t('history.pages.label')}
        page={page}
        pageCount={pageCount}
        onPageChange={setAsked}
        pageLabel={(number) => t('history.pages.page', { page: number })}
        status={t('history.pages.status', { page, total: pageCount })}
        previousLabel={t('history.pages.previous')}
        nextLabel={t('history.pages.next')}
        firstPageReason={t('history.pages.first')}
        lastPageReason={t('history.pages.last')}
      />
    </Stack>
  );
}
