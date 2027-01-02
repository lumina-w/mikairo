import type { GroupedSectionProps } from '@mikairo/ui';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Task } from '@/features/tasks/task-ticks';
import {
  applyFilters,
  type ChosenValues,
  type OrganizeFilter,
  type OrganizeSort,
  sortItems,
} from '@/features/today/organize/organize';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterWindow } from '@/shared/filters/filters';
import type { LocalDate } from '@/shared/lib/dates';

const STATUSES = ['pending', 'done'] as const;
const TIMES = ['late', 'today', 'upcoming', 'undated'] as const;
/** After any day, so the tasks without one go last. */
const NO_DAY = '9999';

/** When a pending task is for; a done one is for no day any more, so a filter by day leaves it out. */
function timeOf({ done_at: done, due_date: due }: Task, today: LocalDate) {
  if (done) return 'done';
  if (!due) return 'undated';
  if (due === today) return 'today';
  return due < today ? 'late' : 'upcoming';
}

interface TaskFilter {
  button: ReactElement | undefined;
  chips: Required<Pick<GroupedSectionProps, 'filters' | 'filtersLabel'>>;
  /** The values that are on, as one text; empty with no filter. */
  on: string;
  /** Why a task cannot move: with a filter or another order it has no place of its own. */
  held: string | undefined;
  /** What is left of some tasks, in the order in force. */
  show: (tasks: readonly Task[]) => Task[];
  window: ReactElement;
}

/**
 * Filters the tasks of a list by status and by day, and orders them by day, with the window every
 * page uses. The order of the person is the default. It lasts while the list is on screen.
 */
export function useTaskFilter(tasks: readonly Task[], today: LocalDate): TaskFilter {
  const { t, i18n } = useTranslation(['tasks', 'today']);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ChosenValues>({});
  const [order, setOrder] = useState('mine');
  const filters: (OrganizeFilter<Task> & { options: { label: string; value: string }[] })[] = [
    {
      id: 'status',
      label: t('today:filters.status'),
      allLabel: t('today:organize.all'),
      countLabel: (count) => t('today:filters.statuses', { count }),
      options: STATUSES.map((value) => ({ value, label: t(`organize.${value}`) })),
      valueOf: (task) => (task.done_at ? 'done' : 'pending'),
    },
    {
      id: 'time',
      label: t('organize.time'),
      allLabel: t('organize.allTimes'),
      countLabel: (count) => t('organize.times', { count }),
      options: TIMES.map((value) => ({ value, label: t(`organize.${value}`) })),
      valueOf: (task) => timeOf(task, today),
    },
  ];
  const byDay: OrganizeSort<Task> = {
    value: 'day',
    label: t('organize.time'),
    compare: (a, b) => (a.due_date ?? NO_DAY).localeCompare(b.due_date ?? NO_DAY),
  };
  const value = Object.fromEntries(Object.entries(values).map(([id, list]) => [id, [...list]]));
  const active = activeFilters(filters, value);
  const filtered = active.length > 0;
  const sorted = order === byDay.value;
  return {
    on: active.map((item) => `${item.id}-${item.value}`).join(' '),
    held: filtered ? t('held.filter') : sorted ? t('held.sort') : undefined,
    show: (items) => {
      const left = applyFilters(items, filters, values);
      return sorted ? sortItems(left, byDay, ({ title }) => title, i18n.language) : left;
    },
    chips: {
      filtersLabel: t('today:organize.active'),
      filters: active.map(({ id, value: chosen, filter, label }) => {
        const names = { filter, value: label };
        return {
          key: `${id}-${chosen}`,
          label: t('today:organize.chip', names),
          removeLabel: t('today:organize.remove', names),
          onRemove: () =>
            setValues({ ...values, [id]: (values[id] ?? []).filter((other) => other !== chosen) }),
        };
      }),
    },
    // One task has nothing to filter or order, unless something is already on.
    button:
      tasks.length > 1 || filtered || sorted ? (
        <FilterButton
          organize
          count={active.length}
          section={t('title')}
          onClick={() => setOpen(true)}
        />
      ) : undefined,
    window: (
      <FilterWindow
        open={open}
        title={t('today:organize.title', {
          section: t('title').toLocaleLowerCase(i18n.language),
        })}
        filters={filters}
        organize={[
          {
            id: 'sort',
            label: t('today:organize.sortBy'),
            options: [
              { value: 'mine', label: t('organize.mine') },
              { value: byDay.value, label: byDay.label },
            ],
          },
        ]}
        value={{ ...value, sort: [order] }}
        onClose={() => setOpen(false)}
        onApply={({ sort, ...next }) => {
          setValues(next);
          setOrder(sort?.[0] ?? 'mine');
          setOpen(false);
        }}
      />
    ),
  };
}
