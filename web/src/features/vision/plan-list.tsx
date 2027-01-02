import {
  Button,
  GroupedSection,
  type GroupedSectionGroup,
  type GroupedSectionItem,
  ListRow,
} from '@mikairo/ui';
import { CircleDashed, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { CheckpointDialog } from '@/features/vision/checkpoint-dialogs';
import type { VisionFilters } from '@/features/vision/filter-matches';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import { isOpen } from '@/features/vision/objective-status';
import { PlanGuide } from '@/features/vision/plan-guide';
import { PlanLineRow, type PlanView } from '@/features/vision/plan-line-row';
import { byArea, type PlanRow } from '@/features/vision/plan-rows';
import { usePlanText } from '@/features/vision/use-plan-text';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useVisionFilters } from '@/features/vision/use-vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { openPeriodsOf } from '@/features/vision/vision-periods';
import { averageShare } from '@/features/vision/year-shares';

/** The row of an objective with nothing of its own in the quarter, and the way to add it. */
function MissingRow({ row, quarter, view }: { row: PlanRow; quarter: number; view: PlanView }) {
  const { t } = useTranslation('vision');
  const text = usePlanText(view.today);
  const { entry, objective, half } = row;
  const free =
    objective && isOpen(objective.status)
      ? openPeriodsOf(objective.year, objective.deadline, view.today).some(
          ({ span, number }) => span === 'quarter' && number === quarter,
        )
      : false;
  const shared = {
    icon: CircleDashed,
    title: t('plan.missing'),
    ...(half
      ? { description: t('plan.missingHalf', { what: text.expected(entry.objective, half) }) }
      : {}),
  };
  if (!objective || !free) return <ListRow {...shared} />;
  return (
    <ListRow
      {...shared}
      control="button"
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Plus}
          aria-label={t('plan.addTo', { objective: objective.title })}
          onClick={() => view.onEdit(objective, undefined)}
          {...blockedBy(view.online ? undefined : t('offlineReason'))}
        >
          {t('plan.addShort')}
        </Button>
      }
    />
  );
}

/**
 * The other objectives of a quarter (flow 26, step 4): by area, under their objective of the year,
 * the one of the quarter and, closed under it, those of its months. Late ones go first and the ones
 * with nothing in the quarter, last.
 */
export function PlanList({
  year,
  quarter,
  rows,
  view,
  filters,
  onFilters,
  empty,
  onOpen,
}: {
  year: number;
  quarter: number;
  rows: readonly PlanRow[];
  view: Omit<PlanView, 'onEdit'>;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
  /** What shows without rows. */
  empty: ReactNode;
  /** Shows the summary of an objective. */
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t } = useTranslation(['vision', 'goals', 'common']);
  const { areas, areaOf } = useVisionAreas();
  const { percent } = useVisionText();
  const { active, button, sheet } = useVisionFilters({ view: 'plan', year, filters, onFilters });
  const [editing, setEditing] = useState<{
    objective: Objective;
    checkpoint: Checkpoint | undefined;
  }>();
  const shared: PlanView = {
    ...view,
    onEdit: (objective, checkpoint) => setEditing({ objective, checkpoint }),
  };

  const itemOf = (row: PlanRow): GroupedSectionItem => {
    const { entry, line, months } = row;
    return {
      key: entry.objective.id,
      row: line ? (
        <PlanLineRow row={row} line={line} view={shared} />
      ) : (
        <MissingRow row={row} quarter={quarter} view={shared} />
      ),
      details: {
        label: t('plan.months', { objective: entry.objective.title }),
        items: months.map((month, index) => (
          <PlanLineRow
            key={month.checkpoint.id}
            as="li"
            divider={index > 0}
            row={row}
            line={month}
            view={shared}
          />
        )),
      },
    };
  };

  /** How many objectives it has in the quarter, how far they are and how many are late. */
  const progressOf = (inside: readonly PlanRow[]) => {
    const planned = inside.filter(({ line }) => line);
    if (planned.length === 0) return t('plan.none');
    const share = averageShare(
      { objectives: planned.flatMap(({ objective }) => objective ?? []), quarter },
      year,
      view.today,
      view.shares,
    );
    const late = planned.filter((row) => row.late).length;
    return [
      t('board.count', { count: planned.length }),
      typeof share === 'number' ? percent(share) : undefined,
      late > 0 ? t('plan.lateCount', { count: late }) : undefined,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const groups = byArea(
    rows,
    areas.map(({ key }) => key),
  ).map(({ area, rows: inside }): GroupedSectionGroup => {
    const { name, color } = areaOf(area);
    return {
      key: area,
      ...(name ? { label: name } : {}),
      color,
      progress: progressOf(inside),
      subgroups: inside.map((row) => ({
        key: row.entry.objective.id,
        heading: {
          label: row.entry.objective.title,
          link: <ObjectiveLink objective={row.entry.objective} onOpen={onOpen} />,
        },
        items: [itemOf(row)],
      })),
    };
  });

  return (
    <>
      <GroupedSection
        id="plan-others"
        title={t('goals:quarter.others')}
        progress={t('board.count', { count: rows.filter(({ line }) => line).length })}
        info={{ label: t('plan.guide.title'), content: <PlanGuide />, width: 'lg' }}
        action={button}
        filters={active.map(({ id, value, filter, label }) => {
          const chip = t('common:filters.chip', { filter, value: label });
          return {
            key: `${id}-${value}`,
            label: chip,
            removeLabel: t('filters.remove', { filter: chip }),
            onRemove: () =>
              onFilters({
                ...filters,
                [id]: (filters[id] ?? []).filter((other) => other !== value),
              }),
          };
        })}
        filtersLabel={t('filters.active')}
        collapseAllLabel={t('plan.collapseAll')}
        expandAllLabel={t('plan.expandAll')}
        completeLabel={t('checkpoint.state.reached')}
        empty={empty}
        groups={groups}
      />
      {sheet}
      {editing ? (
        <CheckpointDialog
          objective={editing.objective}
          checkpoint={editing.checkpoint}
          free={openPeriodsOf(year, editing.objective.deadline, view.today).filter(
            ({ span, number }) => span === 'quarter' && number === quarter,
          )}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </>
  );
}
