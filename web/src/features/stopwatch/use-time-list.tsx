import { CategoryDot, ListRow, Pagination } from '@mikairo/ui';
import { type ReactElement, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import type { TimedLog } from '@/features/stopwatch/timed-logs';
import type { components } from '@/shared/api/schema.gen';
import { HistoryFilter } from '@/shared/filters/history-filter';
import { usePages } from '@/shared/hooks/use-pages';
import { areaColor } from '@/shared/lib/life-areas';

type LogSource = components['schemas']['LogSource'];

const PAGE_SIZE = 10;
const SOURCES: readonly LogSource[] = ['stopwatch', 'manual', 'serving'];
const NONE: readonly LogSource[] = [];

/**
 * The parts of a list of times (flow 09): the filter by source, the rows of the page on screen, ten
 * at a time, and how many there are. Each list places them under its own title.
 */
export function useTimeList({
  times,
  branches,
  offered = NONE,
  detailOf,
  openOf,
  pagesLabel,
}: {
  /** The latest first. */
  times: readonly TimedLog[];
  branches: ReadonlyMap<string, Branch>;
  /** The sources the filter always has; any other shows when a time comes from it. */
  offered?: readonly LogSource[];
  /** What goes under the name of the habit; an empty part is left out. */
  detailOf: (time: TimedLog) => readonly (string | null)[];
  /** What the row opens; nothing for a row with no more to show. */
  openOf: (time: TimedLog) => (() => void) | undefined;
  /** Names the pages, such as "Pages of today's times". */
  pagesLabel: string;
}): { count: number; filter: ReactNode; rows: ReactElement[]; pages: ReactNode } {
  const { t, i18n } = useTranslation(['stopwatch', 'habitDetail', 'onboarding']);
  const [picked, setPicked] = useState<LogSource>();
  const sources = SOURCES.filter(
    (source) => offered.includes(source) || times.some(({ log }) => log.source === source),
  );
  // Deleting the last time of a source may take its choice away.
  const source = sources.find((item) => item === picked);
  const kept = source ? times.filter(({ log }) => log.source === source) : times;
  const { shown, pagination, goTo } = usePages(kept, PAGE_SIZE, pagesLabel);

  return {
    count: kept.length,
    filter:
      times.length > 0 && sources.length > 1 ? (
        <HistoryFilter<LogSource>
          label={t('times.filter')}
          allLabel={t('times.all')}
          options={sources.map((value) => ({
            value,
            label: t(`habitDetail:page.source.${value}`),
          }))}
          value={source}
          onChange={(value) => {
            setPicked(value);
            goTo(1);
          }}
        />
      ) : null,
    rows: shown.map((time) => {
      const { habit, log, minutes } = time;
      const area = branches.get(habit.subcategory)?.area.key;
      const open = openOf(time);
      const row = {
        as: 'li' as const,
        divider: true,
        leading: <CategoryDot color={(area && areaColor[area]) ?? 'slate'} />,
        title: habit.title,
        description: detailOf(time).filter(Boolean).join(' · '),
        value: amountText(minutes, 'minutes', null, t, i18n.language),
      };
      return open ? (
        <ListRow key={log.id} {...row} control="chevron" onClick={open} />
      ) : (
        <ListRow key={log.id} {...row} />
      );
    }),
    pages: <Pagination {...pagination} />,
  };
}
