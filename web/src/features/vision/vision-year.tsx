import { Stack, Text, YearGrid, type YearGridCell } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { byOrder } from '@/features/vision/board-order';
import { matchesYear, type VisionFilters } from '@/features/vision/filter-matches';
import type { Objective, Vision } from '@/features/vision/use-vision';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { TABLET_QUERY } from '@/features/vision/vision-overview';
import { quarterNumber } from '@/features/vision/vision-periods';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { LocalDate } from '@/shared/lib/dates';

const QUARTERS = [1, 2, 3, 4] as const;

/** The checkpoints that end in a quarter: its own and the half-year one. */
const endingIn = ({ checkpoints }: Objective, quarter: number) =>
  checkpoints.filter((row) => quarterNumber(row.period_end) === quarter);

/**
 * The year of a vision quarter by quarter (flow 28, step 6): the checkpoint of each objective in
 * each one, to see how the year is spread.
 */
export function VisionYearView({
  vision,
  today,
  filters,
  onFilters,
}: {
  vision: Vision;
  today: LocalDate;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
}) {
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  const { checkpointName, periodName } = useVisionText();
  const wide = useMediaQuery(TABLET_QUERY);
  const { year } = vision;
  const shown = vision.objectives
    .filter((objective) => matchesYear(objective, filters))
    .sort(byOrder);

  const cellOf = (objective: Objective, quarter: number): YearGridCell | null => {
    const ending = endingIn(objective, quarter);
    // The quarter's own goes first; the row says there is one of the half-year too.
    const checkpoint = ending.find(({ span }) => span === 'quarter') ?? ending[0];
    if (!checkpoint) return null;
    return {
      state: checkpoint.state,
      halfYear: checkpoint.span === 'half_year',
      label: t('yearGrid.cell', {
        title: objective.title,
        period: checkpointName(checkpoint),
        state: t(`yearGrid.state.${checkpoint.state}`),
      }),
    };
  };
  const rows = areas.map(({ key, name, color }) => {
    const objectives = shown.filter(({ area }) => area === key);
    return {
      key,
      label: name,
      color,
      summary: t('board.count', { count: objectives.length }),
      rows: objectives.map((objective) => ({
        id: objective.id,
        title: objective.title,
        link: <Link to={`/vision/objectives/${objective.id}`} />,
        cells: QUARTERS.map((quarter) => cellOf(objective, quarter)),
        ...(QUARTERS.some((quarter) => endingIn(objective, quarter).length > 1)
          ? { note: t('yearGrid.alsoHalfYear') }
          : {}),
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
          caption={t('yearGrid.caption', { year })}
          areas={rows}
          defaultOpenKeys={wide ? rows.map(({ key }) => key) : [first.key]}
          quarters={QUARTERS.map((quarter) => ({
            label: periodName({ span: 'quarter', number: quarter }),
            shortLabel: t('yearGrid.short', { quarter }),
            count: t('yearGrid.count', {
              count: shown.reduce((sum, item) => sum + endingIn(item, quarter).length, 0),
            }),
            current: today.startsWith(String(year)) && quarterNumber(today) === quarter,
            link: <Link to={`/vision?year=${year}&view=plan&quarter=${quarter}`} />,
          }))}
          labels={{
            empty: t('yearGrid.empty'),
            halfYear: t('yearGrid.halfYear'),
            legend: t('yearGrid.legend'),
            objective: t('yearGrid.objective'),
            states: {
              locked: t('yearGrid.state.locked'),
              missed: t('yearGrid.state.missed'),
              open: t('yearGrid.state.open'),
              reached: t('yearGrid.state.reached'),
            },
          }}
        />
      ) : null}
    </Stack>
  );
}
