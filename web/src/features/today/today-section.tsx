import {
  CollapsibleSection,
  type CollapsibleSectionProps,
  GroupedSection,
  type GroupedSectionGroup,
  type GroupedSectionProps,
} from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { sectionElementId, useShownSection } from '@/features/today/section-registry';
import { type TodaySectionId, useOpenGroups, useSectionOpen } from '@/features/today/section-state';

/** The sections whose groups the menu of the page lists too. */
const GROUPS_IN_MENU: readonly TodaySectionId[] = [
  'build',
  'goals',
  'habitsBuild',
  'habitsQuit',
  'quit',
];

/** How many items a section always shows: four cards. */
const LIMIT = 4;

/** A section of Today: it shows its first items and the person opens the rest in place. */
export function TodaySection({
  id,
  showAll = false,
  ...section
}: Pick<
  CollapsibleSectionProps,
  'action' | 'empty' | 'filters' | 'filtersLabel' | 'gap' | 'groups' | 'progress' | 'title'
> & {
  id: TodaySectionId;
  /** Shows everything with no button, such as the results of a filter. */
  showAll?: boolean;
}) {
  const { t } = useTranslation('today');
  const [open, setOpen] = useSectionOpen(id);
  useShownSection({ id, label: section.title, progress: section.progress });
  return (
    <CollapsibleSection
      {...section}
      id={sectionElementId(id)}
      {...(showAll ? {} : { limit: LIMIT })}
      columns={2}
      open={open}
      onOpenChange={setOpen}
      moreLabel={(count) => t('sections.more', { count })}
      lessLabel={t('sections.less')}
    />
  );
}

/**
 * A group of a section of Today, such as a life area. Its `key` remembers whether it is open, so
 * it says how the section is grouped when that can change, such as `status/late`.
 */
export type TodayGroup = Omit<GroupedSectionGroup, 'complete' | 'progress'> & {
  /** How many of its items are done, also while it is closed. */
  done: number;
  total: number;
  /** What it says instead of "2 of 5", when nothing in it is ticked off. */
  progress?: string;
  /** Starts closed every day, instead of the way the person left it. */
  daily?: boolean;
};

/**
 * A section of Today whose groups open and close, each with its progress in sight. The complete
 * ones start closed when the day loads, and what the person opens or closes is remembered on this
 * device. While a filter is on, every group with results is open.
 */
export function TodayGroupedSection({
  id,
  day,
  groups,
  columns = 2,
  showAll = false,
  ...section
}: Pick<
  GroupedSectionProps,
  'action' | 'columns' | 'empty' | 'filters' | 'filtersLabel' | 'gap' | 'progress' | 'title'
> & {
  id: TodaySectionId;
  /** The day on screen; another one takes its own starting state. */
  day: string;
  groups: readonly TodayGroup[];
  /** Whether a filter is on: every group opens and what is remembered stays as it was. */
  showAll?: boolean;
}) {
  const { t } = useTranslation('today');
  const items: GroupedSectionGroup[] = groups.map(({ done, total, progress, ...group }) => ({
    ...group,
    complete: done >= total,
    progress: progress ?? t('sections.progress', { done, total }),
  }));
  const [openKeys, setOpen] = useOpenGroups(
    id,
    groups.map(({ key, done, total, daily }) => ({ key, complete: done >= total, daily })),
    {
      day,
      filter: showAll ? (section.filters ?? []).map((filter) => filter.key).join(' ') : undefined,
    },
  );
  useShownSection({
    id,
    label: section.title,
    progress: section.progress,
    groups: GROUPS_IN_MENU.includes(id)
      ? items.flatMap(({ key, label, progress, subgroups }) =>
          label && subgroups.some((subgroup) => subgroup.items.length > 0)
            ? [{ key, label, progress }]
            : [],
        )
      : [],
    openGroup: (key) => {
      if (!openKeys.includes(key)) setOpen([key], true);
    },
  });
  return (
    <GroupedSection
      {...section}
      id={sectionElementId(id)}
      columns={columns}
      groups={items}
      openKeys={openKeys}
      onOpenChange={setOpen}
      collapseAllLabel={t('sections.collapseAll')}
      expandAllLabel={t('sections.expandAll')}
      completeLabel={t('sections.complete')}
    />
  );
}
