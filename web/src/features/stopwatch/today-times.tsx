import { CategoryDot, ListRow, ListSection, Pagination, SelectField, Stack } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

type Habit = components['schemas']['Habit'];
type HabitLog = components['schemas']['HabitLog'];
type LogSource = components['schemas']['LogSource'];

const PAGE_SIZE = 10;
const ALL = 'all';
const SOURCES: LogSource[] = ['stopwatch', 'manual', 'serving'];

/** The minutes of a log, whether they are the unit of the habit or its extra unit. */
const minutesOf = (habit: Habit, log: HabitLog) =>
  (habit.unit === 'minutes' ? log.value : log.extra_value) ?? 0;

/**
 * The times logged today with their total (flow 09), as every history of the app: rows, the latest
 * first, ten a page, with one filter when they come from several sources. The row of a habit that
 * adds its logs up opens them, to edit or delete; one with a single answer a day opens nothing.
 */
export function TodayTimes({
  habits,
  logs,
  branches,
  timeZone,
  onOpen,
}: {
  habits: readonly Habit[];
  logs: readonly HabitLog[];
  branches: ReadonlyMap<string, Branch>;
  timeZone: string;
  onOpen: (habit: Habit) => void;
}) {
  const { t, i18n } = useTranslation(['stopwatch', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const [picked, setPicked] = useState<LogSource>();
  const [asked, setAsked] = useState(1);
  const times = logs
    .flatMap((log) => {
      const habit = habits.find(({ id }) => id === log.habit);
      const minutes = habit ? minutesOf(habit, log) : 0;
      return habit && minutes > 0 ? [{ habit, log, minutes }] : [];
    })
    .sort((a, b) => b.log.client_created_at.localeCompare(a.log.client_created_at));
  const sources = SOURCES.filter((source) => times.some(({ log }) => log.source === source));
  // Deleting the last time of a source takes its filter away, and maybe the last page.
  const source = sources.find((item) => item === picked);
  const shown = source ? times.filter(({ log }) => log.source === source) : times;
  const pageCount = Math.ceil(shown.length / PAGE_SIZE);
  const page = Math.max(1, Math.min(asked, pageCount));
  const amount = (minutes: number) => amountText(minutes, 'minutes', null, t, locale);
  return (
    <Stack gap={4}>
      {sources.length > 1 ? (
        <SelectField
          label={t('times.filter')}
          placeholder={t('times.all')}
          labels={{ empty: t('times.noOptions') }}
          options={[
            { value: ALL, label: t('times.all') },
            ...sources.map((value) => ({ value, label: t(`habitDetail:page.source.${value}`) })),
          ]}
          value={source ?? ALL}
          onValueChange={(value) => {
            setPicked(SOURCES.find((item) => item === value));
            setAsked(1);
          }}
        />
      ) : null}
      <ListSection
        title={t('times.title', {
          total: amount(times.reduce((sum, { minutes }) => sum + minutes, 0)),
        })}
        {...(shown.length > 0 ? { footer: t('times.count', { count: shown.length }) } : {})}
      >
        {shown.length === 0 ? (
          <ListRow as="li" title={t('times.empty')} />
        ) : (
          shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ habit, log, minutes }) => {
            const area = branches.get(habit.subcategory)?.area.key;
            return (
              <ListRow
                key={log.id}
                as="li"
                divider
                leading={<CategoryDot color={(area && areaColor[area]) ?? 'slate'} />}
                title={habit.title}
                description={[
                  formatInstant(log.client_created_at, timeZone, locale, {
                    hour: 'numeric',
                    minute: '2-digit',
                  }),
                  t(`habitDetail:page.source.${log.source}`),
                  log.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                value={amount(minutes)}
                {...(habit.repeatable
                  ? { control: 'chevron' as const, onClick: () => onOpen(habit) }
                  : {})}
              />
            );
          })
        )}
      </ListSection>
      <Pagination
        label={t('times.pages.label')}
        page={page}
        pageCount={pageCount}
        onPageChange={setAsked}
        pageLabel={(number) => t('times.pages.page', { page: number })}
        status={t('times.pages.status', { page, total: pageCount })}
        previousLabel={t('times.pages.previous')}
        nextLabel={t('times.pages.next')}
        firstPageReason={t('times.pages.first')}
        lastPageReason={t('times.pages.last')}
      />
    </Stack>
  );
}
