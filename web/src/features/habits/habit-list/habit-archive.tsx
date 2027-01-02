import {
  ListRow,
  ListSection,
  Pagination,
  Stack,
  StatusPill,
  type StatusPillTone,
} from '@mikairo/ui';
import { type LucideIcon, TrendingDown, TrendingUp } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import type { Habit } from '@/features/habits/use-habits';
import { HistoryFilter } from '@/shared/filters/history-filter';
import { usePages } from '@/shared/hooks/use-pages';
import { deviceTimeZone, formatInstant } from '@/shared/lib/dates';

const PAGE_SIZE = 10;
const KINDS = ['positive', 'negative'] as const;

const MARKS: Record<Habit['kind'], { icon: LucideIcon; tone: StatusPillTone }> = {
  positive: { icon: TrendingUp, tone: 'success' },
  negative: { icon: TrendingDown, tone: 'warning' },
};

const archivedTime = ({ habit }: HabitEntry) => Date.parse(habit.archived_at ?? '') || 0;

/**
 * The archived habits (flow 07), as every history of the app: rows by date, the last one archived
 * first, with one filter, ten a page. A row opens the summary of its habit.
 */
export function HabitArchive({
  matches,
  query,
  initialKind,
  empty,
  onOpen,
}: {
  /** The archived habits the search leaves. */
  matches: readonly HabitEntry[];
  /** The search itself: another one starts on the first page. */
  query: string;
  /** The kind the address asks for. */
  initialKind: string | null;
  /** What shows when the search and the filter leave nothing. */
  empty: ReactNode;
  onOpen: (habit: Habit) => void;
}) {
  const { t, i18n } = useTranslation(['habitList', 'categories']);
  const locale = i18n.language;
  const me = useMe();
  const timeZone = me.data?.timezone ?? deviceTimeZone();
  const [kind, setKind] = useState(() => KINDS.find((value) => value === initialKind));
  const [searched, setSearched] = useState(query);

  const rows = matches
    .filter(({ habit }) => !kind || habit.kind === kind)
    .sort(
      (a, b) =>
        archivedTime(b) - archivedTime(a) || a.habit.title.localeCompare(b.habit.title, locale),
    );
  const { shown, pagination, goTo } = usePages(rows, PAGE_SIZE, t('archive.pages'));
  if (searched !== query) {
    setSearched(query);
    goTo(1);
  }

  return (
    <Stack gap={4}>
      <HistoryFilter
        label={t('archive.filter')}
        allLabel={t('archive.all')}
        options={KINDS.map((value) => ({ value, label: t(`categories:habits.kind.${value}`) }))}
        value={kind}
        onChange={(value) => {
          setKind(value);
          goTo(1);
        }}
      />
      {rows.length === 0 ? (
        empty
      ) : (
        <ListSection
          title={t('categories:habits.tabs.archived')}
          footer={t('sections.count', { count: rows.length })}
        >
          {shown.map(({ habit, branch }) => (
            <ListRow
              key={habit.id}
              as="li"
              divider
              control="chevron"
              title={habit.title}
              description={[
                ...(branch ? [nameIn(branch.area, locale)] : []),
                ...(habit.archived_at
                  ? [
                      t('archive.date', {
                        date: formatInstant(habit.archived_at, timeZone, locale, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }),
                      }),
                    ]
                  : []),
              ].join(' · ')}
              trailing={
                <StatusPill {...MARKS[habit.kind]}>
                  {t(`categories:habits.kind.${habit.kind}`)}
                </StatusPill>
              }
              onClick={() => onOpen(habit)}
            />
          ))}
        </ListSection>
      )}
      <Pagination {...pagination} />
    </Stack>
  );
}
