import { SegmentedControl, Stack } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import type { Label } from '@/features/habits/habit-form/use-habit-form-data';
import { HabitItem, type OpenedSummary } from '@/features/habits/habit-list/habit-item';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import { useHabitOrganize } from '@/features/habits/habit-list/use-habit-organize';
import { nestGroups } from '@/features/today/organize/nested-groups';
import type { ChosenValues } from '@/features/today/organize/organize';
import { useOrganize } from '@/features/today/organize/use-organize';
import { TodayGroupedSection } from '@/features/today/today-section';
import { useMediaQuery } from '@/shared/hooks/use-media-query';

/** The columns of the list fit from 1280 px, beside the navigation, as in Today. */
const LIST_QUERY = '(min-width: 80rem)';

/**
 * The habits to build or to quit of the list page, filtered, grouped and sorted on their own as the
 * sections of Today: by area and category until the person chooses otherwise.
 */
export function HabitSection({
  id,
  entries,
  matches,
  labels,
  asked,
  day,
  searching,
  onOpen,
}: {
  id: 'habitsBuild' | 'habitsQuit';
  /** Every habit of the section, which gives the filters their options. */
  entries: readonly HabitEntry[];
  /** The ones the search leaves. */
  matches: readonly HabitEntry[];
  labels: readonly Label[];
  /** The filters the address brings. */
  asked: ChosenValues;
  /** The day on screen, which gives the groups their starting state. */
  day: string;
  searching: boolean;
  onOpen: (opened: OpenedSummary) => void;
}) {
  const { t } = useTranslation(['habitList', 'categories', 'today']);
  const title = t(id === 'habitsBuild' ? 'sections.build' : 'sections.quit');
  const desktop = useMediaQuery(LIST_QUERY);
  const {
    groups,
    grouping,
    view: chosen,
    setView,
    section,
    sheet,
  } = useOrganize({
    id,
    title,
    items: matches,
    nameOf: ({ habit }) => habit.title,
    emptyText: t('categories:habits.empty.filtered.title'),
    initial: asked,
    ...useHabitOrganize(entries, labels),
  });
  // It stays mounted without results, so the filters last while the person types.
  if (matches.length === 0) return null;
  const view = desktop && chosen === 'list' ? 'list' : 'cards';

  return (
    <>
      <TodayGroupedSection
        id={id}
        day={day}
        title={title}
        progress={t('sections.count', { count: matches.length })}
        {...section}
        showAll={section.showAll || searching}
        action={
          <>
            {desktop ? (
              <Stack>
                <SegmentedControl
                  size="sm"
                  aria-label={t('today:view.label', { section: title })}
                  value={view}
                  onValueChange={setView}
                  options={[
                    { value: 'cards', label: t('today:view.cards') },
                    { value: 'list', label: t('today:view.list') },
                  ]}
                />
              </Stack>
            ) : null}
            {section.action}
          </>
        }
        {...(view === 'list' ? { columns: 1 as const, gap: 1 as const } : {})}
        groups={nestGroups(groups, {
          grouping,
          // Nothing is ticked off here: a group says how many habits it has.
          count: (items) => ({
            done: 0,
            total: items.length,
            progress: t('sections.count', { count: items.length }),
          }),
          render: (entry, headingLevel) => (
            <HabitItem
              key={entry.habit.id}
              entry={entry}
              view={view}
              headingLevel={headingLevel}
              onOpen={onOpen}
            />
          ),
        })}
      />
      {sheet}
    </>
  );
}
