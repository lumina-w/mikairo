import { CollapsibleSection, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import { type TimedLog, totalMinutes } from '@/features/stopwatch/timed-logs';
import { useTimeList } from '@/features/stopwatch/use-time-list';
import { sectionElementId, useShownSection } from '@/features/today/section-registry';
import { formatInstant } from '@/shared/lib/dates';

/**
 * The times logged today with their total (flow 09), a section of the page as the habits to time:
 * the latest first, ten a page, with one filter when they come from several sources. The row of a
 * habit that adds its logs up opens them, to edit or delete; one with a single answer a day opens
 * nothing.
 */
export function TodayTimes({
  times,
  branches,
  timeZone,
  onOpen,
}: {
  /** The latest first. */
  times: readonly TimedLog[];
  branches: ReadonlyMap<string, Branch>;
  timeZone: string;
  onOpen: (habit: TimedLog['habit']) => void;
}) {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const { count, filter, rows, pages } = useTimeList({
    times,
    branches,
    detailOf: ({ log }) => [
      formatInstant(log.client_created_at, timeZone, locale, {
        hour: 'numeric',
        minute: '2-digit',
      }),
      t(`habitDetail:page.source.${log.source}`),
      log.note,
    ],
    openOf: ({ habit }) => (habit.repeatable ? () => onOpen(habit) : undefined),
    pagesLabel: t('times.pages'),
  });
  const section = {
    title: t('times.title'),
    progress: amountText(totalMinutes(times), 'minutes', null, t, locale),
  };
  useShownSection({ id: 'times', label: section.title, progress: section.progress });
  return (
    <Stack gap={3}>
      <CollapsibleSection
        {...section}
        id={sectionElementId('times')}
        action={filter}
        gap={1}
        groups={[{ key: 'times', items: rows }]}
        empty={
          <Text as="p" tone="muted">
            {t('times.empty')}
          </Text>
        }
        moreLabel={(hidden) => t('today:sections.more', { count: hidden })}
        lessLabel={t('today:sections.less')}
      />
      {count > 0 ? (
        <Text as="p" variant="caption" tone="muted">
          {t('times.count', { count })}
        </Text>
      ) : null}
      {pages}
    </Stack>
  );
}
