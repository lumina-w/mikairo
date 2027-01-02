import { ArchiveRestore, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import {
  HabitHistoryPanel,
  HabitProgressPanel,
  HabitRulesPanel,
} from '@/features/habits/habit-summary/habit-panels';
import { useKnownHabit } from '@/features/habits/habit-summary/use-known-habit';
import type { Habit } from '@/features/habits/use-habits';
import {
  type DetailAction,
  DetailDialog,
  type DetailTab,
} from '@/features/today/detail/detail-dialog';
import { HabitPlanPanel } from '@/features/today/detail/habit-plan-panel';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, todayIn } from '@/shared/lib/dates';

const listOf = (branch: Record<string, string>) => `/habits?${new URLSearchParams(branch)}`;

/** The Habits page acts on the habit; the other pages only read it. */
type HabitSummaryAction =
  | { editable?: false; onReactivate?: never }
  | {
      /** Offers the action of the Habits page: Edit, or Reactivate for an archived habit. */
      editable: true;
      /** Runs once the summary is closed, for the page to confirm it (`ReactivateHabitDialog`). */
      onReactivate: (habit: Habit) => void;
    };

/**
 * The summary of a habit over any page that is not about a day (flow 07): how it goes, its last
 * periods, its rules and the plan of a calendar habit. Opened by id; render it only while it is open.
 */
export function HabitSummaryDialog({
  habitId,
  title,
  editable = false,
  onReactivate,
  onClose,
}: {
  habitId: string;
  /** The title the page already shows, for the time the habit takes to load. */
  title?: string;
  onClose: () => void;
} & HabitSummaryAction) {
  const { t, i18n } = useTranslation(['habitList', 'habitDetail', 'today', 'common']);
  const locale = i18n.language;
  const me = useMe();
  const online = useOnline();
  const openForm = useOpenForm();
  const tree = useLifeTree();
  const today = todayIn(me.data?.timezone ?? deviceTimeZone());
  const known = useKnownHabit(habitId);
  const habit = known.data;
  const branch = habit && branchesOf(tree.data ?? []).get(habit.subcategory);

  const disabledReason = online ? undefined : t('habitDetail:page.offlineReason');
  let action: DetailAction | undefined;
  if (editable && habit)
    action =
      habit.status === 'archived'
        ? {
            label: t('habitDetail:unarchive'),
            icon: ArchiveRestore,
            onSelect: () => onReactivate?.(habit),
            disabledReason,
          }
        : {
            label: t('common:actions.edit'),
            icon: Pencil,
            onSelect: () => openForm(`/habits/${habitId}/edit`),
            disabledReason,
          };

  const rules: DetailTab = {
    value: 'rules',
    label: t('today:detail.tabs.rules'),
    panel: <HabitRulesPanel habit={known} />,
  };
  const tabs: DetailTab[] = habit
    ? [
        {
          value: 'progress',
          label: t('today:detail.tabs.progress'),
          panel: <HabitProgressPanel habit={habit} today={today} />,
        },
        // The work of a calendar habit is its plan (flow 15).
        ...(habit.link_type === 'calendar'
          ? [
              {
                value: 'plan',
                label: t('today:detail.tabs.plan'),
                panel: <HabitPlanPanel habit={habit} onLeave={onClose} />,
              },
            ]
          : []),
        {
          value: 'history',
          label: t('today:detail.tabs.history'),
          panel: <HabitHistoryPanel habit={habit} today={today} />,
        },
        rules,
      ]
    : // Its panel shows the wait and the error until the habit is read.
      [rules];

  return (
    <DetailDialog
      title={habit?.title ?? title ?? t('summary.title')}
      path={[
        { label: t('common:nav.habits'), to: '/habits' },
        ...(branch
          ? [
              { label: nameIn(branch.area, locale), to: listOf({ area: branch.area.key }) },
              {
                label: nameIn(branch.category, locale),
                to: listOf({ area: branch.area.key, category: branch.category.key }),
              },
              {
                label: nameIn(branch.subcategory, locale),
                to: listOf({
                  area: branch.area.key,
                  category: branch.category.key,
                  subcategory: branch.subcategory.id,
                }),
              },
            ]
          : []),
      ]}
      detailTo={`/habits/${habitId}`}
      action={action}
      onClose={onClose}
      tabs={tabs}
    />
  );
}
