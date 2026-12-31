import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import {
  HabitHistoryPanel,
  HabitProgressPanel,
  HabitRulesPanel,
  isHistoryEmpty,
} from '@/features/habits/habit-summary/habit-panels';
import { DetailDialog, type DetailTab } from '@/features/today/detail/detail-dialog';
import { HabitPlanPanel } from '@/features/today/detail/habit-plan-panel';
import { useHabitWeek } from '@/features/today/detail/use-habit-week';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, todayIn } from '@/shared/lib/dates';

const listOf = (branch: Record<string, string>) => `/habits?${new URLSearchParams(branch)}`;

/**
 * The summary of a habit over any page that is not about a day (flow 07): how it goes, its last
 * days, its rules and the plan of a calendar habit. Opened by id; render it only while it is open.
 */
export function HabitSummaryDialog({
  habitId,
  title,
  editable = false,
  onClose,
}: {
  habitId: string;
  /** The title the page already shows, for the time the habit takes to load. */
  title?: string;
  /** Offers Edit, the action of the Habits page; the other pages only read it. */
  editable?: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['habitList', 'habitDetail', 'today', 'common']);
  const locale = i18n.language;
  const me = useMe();
  const online = useOnline();
  const openForm = useOpenForm();
  const tree = useLifeTree();
  const today = todayIn(me.data?.timezone ?? deviceTimeZone());
  const week = useHabitWeek(habitId, today, true);
  const habit = week.habit.data;
  const branch = habit && branchesOf(tree.data ?? []).get(habit.subcategory);

  const rules: DetailTab = {
    value: 'rules',
    label: t('today:detail.tabs.rules'),
    panel: <HabitRulesPanel week={week} />,
  };
  const tabs: DetailTab[] = habit
    ? [
        {
          value: 'progress',
          label: t('today:detail.tabs.progress'),
          panel: (
            <HabitProgressPanel
              habit={habit}
              minimum={habit.frequency === 'daily' ? habit.minimum : undefined}
              week={week}
            />
          ),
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
          empty: isHistoryEmpty(week),
          panel: <HabitHistoryPanel habit={habit} week={week} />,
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
      action={
        editable && habit?.status === 'active'
          ? {
              label: t('common:actions.edit'),
              icon: Pencil,
              onSelect: () => openForm(`/habits/${habitId}/edit`),
              disabledReason: online ? undefined : t('habitDetail:page.offlineReason'),
            }
          : undefined
      }
      onClose={onClose}
      tabs={tabs}
    />
  );
}
