import {
  CategoryDot,
  ListRow,
  ListSection,
  Stack,
  Text,
  YearGrid,
  type YearGridCell,
  type YearGridShare,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { byOrder } from '@/features/vision/board-order';
import { matchesYear, type VisionFilters } from '@/features/vision/filter-matches';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import type { Objective, Vision, VisionOverview } from '@/features/vision/use-vision';
import { useYearText } from '@/features/vision/use-year-text';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { quarterNumber } from '@/features/vision/vision-periods';
import { YearCellDialog, YearShareDialog } from '@/features/vision/year-details';
import { YearGuide } from '@/features/vision/year-guide';
import {
  averageShare,
  ownIn,
  partsOf,
  QUARTERS,
  type ShareTarget,
} from '@/features/vision/year-shares';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** From this width of the window every area starts open. */
const TABLET_QUERY = '(min-width: 48rem)';
const NO_GOALS: ReadonlyMap<string, number> = new Map();

/** What is open over the table: a cell or a share. */
type Detail =
  { kind: 'cell'; objective: Objective; quarter: number } | { kind: 'share'; target: ShareTarget };

/**
 * The year of a vision quarter by quarter (flow 28, step 6), in the table of Calendar: what each
 * objective expects in each one, how much of it is done by quarter, by area and in the year, and
 * which areas have nothing yet. A cell and a share open their detail.
 */
export function VisionYearView({
  vision,
  areas: standing = [],
  editable,
  today,
  filters,
  onFilters,
  onOpen,
}: {
  vision: Vision;
  /** How each area goes, when the overview was read. */
  areas?: VisionOverview['areas'] | undefined;
  /** Whether it can take more objectives now. */
  editable: boolean;
  today: LocalDate;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
  /** Shows the summary of an objective. */
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t, i18n } = useTranslation(['vision', 'today']);
  const { areas } = useVisionAreas();
  const { checkpointName, pace, percent, periodName } = useVisionText();
  const text = useYearText(today);
  const [detail, setDetail] = useState<Detail | null>(null);
  const goals =
    useLiveQuery(
      async () => new Map((await db.goals.toArray()).map((goal) => [goal.id, goal.progress_pct])),
      [],
    ) ?? NO_GOALS;
  const openForm = useOpenForm();
  const wide = useMediaQuery(TABLET_QUERY);
  const { year } = vision;
  const shown = vision.objectives
    .filter((objective) => matchesYear(objective, filters))
    .sort(byOrder);

  const cellOf = (objective: Objective, quarter: number): YearGridCell | null => {
    const checkpoint = ownIn(objective, quarter);
    if (!checkpoint) return null;
    const value = text.value(objective, checkpoint);
    const state = t(`yearGrid.state.${checkpoint.state}`);
    return {
      state: checkpoint.state,
      ...(value ? { value } : {}),
      label: t('yearGrid.cell', {
        title: objective.title,
        period: checkpointName(checkpoint),
        state: value ? `${value}, ${state}` : state,
      }),
      detail: {
        hint: text.hint(objective, checkpoint),
        onClick: () => setDetail({ kind: 'cell', objective, quarter }),
      },
    };
  };
  // A blank share keeps why, only read.
  const shareOf = (target: ShareTarget): YearGridShare => {
    const share = averageShare(target, year, today, goals);
    return typeof share === 'number' ? share : t(`yearGrid.share.blank.${share}`);
  };
  const sharesOf = (objectives: readonly Objective[]) =>
    QUARTERS.map((quarter) => shareOf({ objectives, quarter }));
  const shareTitle = ({ area, quarter }: ShareTarget) =>
    t('yearGrid.share.title', {
      what: area ?? t('yearGrid.share.all'),
      period: quarter
        ? periodName({ span: 'quarter', number: quarter })
        : t('yearGrid.share.year', { year }),
    });
  // The pace is of the whole area, so it does not show beside a part of it.
  const partial = Boolean(filters.type?.length || filters.year?.length);
  const standingOf = (key: string | undefined) =>
    partial || !key ? undefined : standing.find((item) => item.area === key);
  const empty = areas.filter(
    ({ key }) =>
      !vision.objectives.some(({ area, status }) => area === key && status !== 'dropped') &&
      (!filters.area?.length || filters.area.includes(key)),
  );
  const rows = areas.map(({ key, name, color }) => {
    const objectives = shown.filter(({ area }) => area === key);
    return {
      key,
      label: name,
      color,
      summary: [
        t('board.count', { count: objectives.length }),
        ...(standingOf(key)?.pace === 'behind' ? [t('overview.behind')] : []),
      ].join(' · '),
      shares: sharesOf(objectives),
      total: shareOf({ objectives }),
      rows: objectives.map((objective) => ({
        id: objective.id,
        title: objective.title,
        link: <ObjectiveLink objective={objective} onOpen={onOpen} />,
        note: pace(objective),
        cells: QUARTERS.map((quarter) => cellOf(objective, quarter)),
        total: objective.progress_pct,
      })),
    };
  });
  const first = rows.find((area) => area.rows.length > 0);

  return (
    <Stack gap={5}>
      <VisionFilterBar
        view="year"
        year={year}
        count={shown.length}
        filters={filters}
        onFilters={onFilters}
      />
      {shown.length === 0 ? <Text tone="muted">{t('board.noneMatches')}</Text> : null}
      {first ? (
        <YearGrid
          // How many areas start open depends on the room there is.
          key={wide ? 'wide' : 'narrow'}
          title={t('yearGrid.title', { year })}
          description={t('yearGrid.description')}
          caption={t('yearGrid.caption', { year })}
          info={{ label: t('yearGrid.guide.title'), content: <YearGuide />, width: '2xl' }}
          legend
          locale={i18n.language}
          collapseAllLabel={t('today:sections.collapseAll')}
          expandAllLabel={t('today:sections.expandAll')}
          areas={rows}
          defaultOpenKeys={wide ? rows.map(({ key }) => key) : [first.key]}
          quarters={QUARTERS.map((quarter) => ({
            label: periodName({ span: 'quarter', number: quarter }),
            shortLabel: t('yearGrid.short', { quarter }),
            count: t('board.count', {
              count: shown.filter((item) => ownIn(item, quarter)).length,
            }),
            share: shareOf({ objectives: shown, quarter }),
            current: today.startsWith(String(year)) && quarterNumber(today) === quarter,
            link: <Link to={`/vision?year=${year}&view=plan&quarter=${quarter}`} />,
          }))}
          total={shareOf({ objectives: shown })}
          shareInfo={({ area: key, quarter: index }) => {
            const target: ShareTarget = {
              objectives: key ? shown.filter(({ area }) => area === key) : shown,
              area: areas.find((area) => area.key === key)?.name,
              quarter: index === undefined ? undefined : QUARTERS[index],
            };
            if (typeof shareOf(target) !== 'number') return undefined;
            const area = target.quarter ? undefined : standingOf(key);
            const average = t('yearGrid.share.hint', { count: partsOf(target, goals).length });
            return {
              label: shareTitle(target),
              hint:
                area && area.progress_pct !== null && area.expected_pct !== null
                  ? `${average}. ${t('card.pace', {
                      progress: percent(area.progress_pct),
                      expected: percent(area.expected_pct),
                    })}`
                  : average,
              onClick: () => setDetail({ kind: 'share', target }),
            };
          }}
          labels={{
            empty: t('yearGrid.empty'),
            objective: t('yearGrid.objective'),
            share: t('yearGrid.share.row'),
            total: t('yearGrid.total'),
            states: {
              locked: t('yearGrid.state.locked'),
              missed: t('yearGrid.state.missed'),
              open: t('yearGrid.state.open'),
              reached: t('yearGrid.state.reached'),
            },
          }}
        />
      ) : null}
      {editable && empty.length > 0 ? (
        <ListSection title={t('yearGrid.emptyAreas')}>
          {empty.map(({ key, name, color }) => (
            <ListRow
              key={key}
              as="li"
              divider
              leading={<CategoryDot color={color} />}
              title={name}
              description={t('yearGrid.addToArea')}
              control="chevron"
              onClick={() => openForm(`/vision/objectives/new?year=${year}&area=${key}`)}
            />
          ))}
        </ListSection>
      ) : null}
      {detail?.kind === 'cell' ? (
        <YearCellDialog
          objective={detail.objective}
          quarter={detail.quarter}
          today={today}
          goals={goals}
          onClose={() => setDetail(null)}
        />
      ) : detail ? (
        <YearShareDialog
          target={detail.target}
          title={shareTitle(detail.target)}
          today={today}
          goals={goals}
          onOpen={onOpen}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </Stack>
  );
}
