import { IconButton, ListRow, Menu, type MenuItem } from '@mikairo/ui';
import {
  CircleCheck,
  CircleX,
  Ellipsis,
  Flag,
  Hourglass,
  ListChecks,
  Lock,
  type LucideIcon,
  Pencil,
  TriangleAlert,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { quarterClosesOn, quarterCreatable, shiftPeriod } from '@/features/goals/goal-periods';
import type { Goal } from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { isOpen } from '@/features/vision/objective-status';
import {
  checkpointOf,
  goalsOfLine,
  type PlanLine,
  planLinePage,
  type PlanRow,
} from '@/features/vision/plan-rows';
import { usePlanText } from '@/features/vision/use-plan-text';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { periodOf } from '@/features/vision/vision-periods';
import { shareOfCheckpoint } from '@/features/vision/year-shares';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import type { LocalDate } from '@/shared/lib/dates';

/** What every row of the list needs from the view. */
export interface PlanView {
  today: LocalDate;
  online: boolean;
  /** The places left for main objectives; nothing when they could not be read. */
  room: number | undefined;
  /** Every goal of the person, once they are read. */
  goals: readonly Goal[];
  /** The progress of the goals the checkpoints became, by id. */
  shares: ReadonlyMap<string, number>;
  /** Opens the detail of a line. */
  onDetail: (row: PlanRow, line: PlanLine) => void;
  /** Changes a checkpoint, or adds one of this quarter. */
  onEdit: (objective: Objective, checkpoint: Checkpoint | undefined) => void;
}

const STATE_ICON: Record<PlanLine['state'], LucideIcon> = {
  locked: Lock,
  missed: CircleX,
  open: Hourglass,
  reached: CircleCheck,
};

/**
 * What an objective expects in the quarter or in one of its months, in one row: how it stands, how
 * far it is and the menu of what can be done with it. What cannot be done yet says why.
 */
export function PlanLineRow({
  row,
  line,
  view,
  as,
  divider = false,
}: {
  row: PlanRow;
  line: PlanLine;
  view: PlanView;
  as?: 'li';
  divider?: boolean;
}) {
  const { t } = useTranslation(['vision', 'goals']);
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const { percent } = useVisionText();
  const text = usePlanText(view.today);
  const { today, online, room } = view;
  const { entry, objective } = row;
  const { checkpoint, goal, state, tasks } = line;
  const whole = checkpointOf(objective, line);
  const title = text.title(entry.objective, line);
  const quarterly = checkpoint.span === 'quarter';
  // A quarter also tells the savings of its objective, which have no month of their own.
  const late = tasks.late > 0 || (quarterly && row.late);
  const planned =
    Boolean(goal) ||
    tasks.total > 0 ||
    line.routine_lists > 0 ||
    (whole?.habits.length ?? 0) > 0 ||
    (quarterly && (entry.savings !== null || row.months.length > 0)) ||
    goalsOfLine(view.goals, row, line).length > 0;
  const share =
    objective && whole && checkpoint.period_start <= today
      ? shareOfCheckpoint(objective, whole, view.shares)
      : undefined;

  const offline = online ? undefined : t('offlineReason');
  /** Why it cannot become a main objective now (R34). */
  const mainReason = () => {
    const { period_start: start } = checkpoint;
    if (offline) return offline;
    if (!quarterCreatable(start, today)) {
      const from = shiftPeriod('quarterly', start, -1);
      return today < from
        ? t('plan.main.from', { date: text.day(from) })
        : t('plan.main.closed', { date: text.day(quarterClosesOn(start)) });
    }
    if (room === undefined) return t('plan.main.failed');
    return room === 0 ? t('goals:quarter.full') : undefined;
  };
  const end = periodOf(checkpoint)?.end;
  const active =
    isOpen(entry.objective.status) &&
    (state === 'open' || state === 'locked') &&
    end !== undefined &&
    end >= today;
  const items: MenuItem[] = active
    ? [
        ...(quarterly && !goal
          ? [
              {
                value: 'main',
                label: t('checkpoint.makeGoal'),
                icon: Flag,
                ...blockedBy(mainReason()),
                onSelect: () =>
                  openForm(
                    `/goals/new?horizon=quarterly&objective=${entry.objective.id}&checkpoint=${checkpoint.id}`,
                  ),
              },
            ]
          : []),
        {
          value: 'tasks',
          label: t('checkpoint.addTasks'),
          icon: ListChecks,
          ...blockedBy(text.opens(line, whole)),
          onSelect: () => void navigate(planLinePage(row, line) + (goal ? '?tab=plan' : '')),
        },
        ...(objective && whole
          ? [
              {
                value: 'edit',
                label: t('checkpoint.edit'),
                icon: Pencil,
                ...blockedBy(offline),
                onSelect: () => view.onEdit(objective, whole),
              },
            ]
          : []),
      ]
    : [];
  const shared = {
    ...(as ? { as } : {}),
    divider,
    icon: late ? TriangleAlert : STATE_ICON[state],
    title,
    titleHint: t('plan.open'),
    onTitleClick: () => view.onDetail(row, line),
    description: text.summary(entry, line, whole, planned),
    ...(share === undefined
      ? {}
      : {
          progress: {
            value: share,
            max: 100,
            valueText: percent(share),
            tone:
              state === 'reached'
                ? ('success' as const)
                : late
                  ? ('warning' as const)
                  : ('action' as const),
          },
        }),
  };
  if (items.length === 0) return <ListRow {...shared} />;
  const named = t('plan.actionsOf', { title, objective: entry.objective.title });
  return (
    <ListRow
      {...shared}
      control="button"
      action={
        <Menu
          label={named}
          items={items}
          trigger={<IconButton type="button" variant="ghost" icon={Ellipsis} aria-label={named} />}
        />
      }
    />
  );
}
