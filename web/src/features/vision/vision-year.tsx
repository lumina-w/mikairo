import {
  CategoryDot,
  ListRow,
  ListSection,
  Stack,
  Text,
  YearGrid,
  type YearGridCell,
} from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { byOrder } from '@/features/vision/board-order';
import { matchesYear, type VisionFilters } from '@/features/vision/filter-matches';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import type { Checkpoint, Objective, Vision, VisionOverview } from '@/features/vision/use-vision';
import { ViewHelp } from '@/features/vision/view-help';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { quarterNumber } from '@/features/vision/vision-periods';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { LocalDate } from '@/shared/lib/dates';

/** From this width of the window every area starts open. */
const TABLET_QUERY = '(min-width: 48rem)';
const QUARTERS = [1, 2, 3, 4] as const;
/** What the help explains, in order. */
const HELP = ['rows', 'cells', 'quarters'] as const;

/** The checkpoints that end in a quarter: its own and the half-year one. */
const endingIn = ({ checkpoints }: Objective, quarter: number) =>
  checkpoints.filter((row) => quarterNumber(row.period_end) === quarter);

/**
 * The year of a vision quarter by quarter (flow 28, step 6): the checkpoint of each objective in
 * each one, to see how the year is spread, how each area goes and which ones have nothing yet.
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
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  const { amount, checkpointName, pace, percent, periodName } = useVisionText();
  const openForm = useOpenForm();
  const wide = useMediaQuery(TABLET_QUERY);
  const { year } = vision;
  const shown = vision.objectives
    .filter((objective) => matchesYear(objective, filters))
    .sort(byOrder);

  /** What a checkpoint expects, or how it ended against it. */
  const valueOf = (objective: Objective, checkpoint: Checkpoint) => {
    const { closed_at, expected_text, expected_value, final_value } = checkpoint;
    if (expected_value === null) return expected_text || undefined;
    const target = amount(objective, expected_value);
    return closed_at && final_value !== null
      ? t('card.figure', { value: amount(objective, final_value), target })
      : target;
  };
  /** The quarter's own goes first, then the one of the half-year. */
  const cellsOf = (objective: Objective, quarter: number): YearGridCell[] =>
    endingIn(objective, quarter)
      .sort((one, other) => Number(one.span !== 'quarter') - Number(other.span !== 'quarter'))
      .map((checkpoint) => {
        const value = valueOf(objective, checkpoint);
        const state = t(`yearGrid.state.${checkpoint.state}`);
        return {
          state: checkpoint.state,
          halfYear: checkpoint.span === 'half_year',
          ...(value ? { value } : {}),
          label: t('yearGrid.cell', {
            title: objective.title,
            period: checkpointName(checkpoint),
            state: value ? `${value}, ${state}` : state,
          }),
        };
      });
  // The progress is of the whole area, so it does not show beside a part of it.
  const partial = Boolean(filters.type?.length || filters.year?.length);
  const paceOf = (key: string) => {
    const area = standing.find((item) => item.area === key);
    if (partial || !area || area.progress_pct === null || area.expected_pct === null) return [];
    const progress = percent(area.progress_pct);
    return [
      t('card.pace', { progress, expected: percent(area.expected_pct) }),
      ...(area.pace === 'behind' ? [t('overview.behind')] : []),
    ];
  };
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
      summary: [t('board.count', { count: objectives.length }), ...paceOf(key)].join(' · '),
      rows: objectives.map((objective) => ({
        id: objective.id,
        title: objective.title,
        link: <ObjectiveLink objective={objective} onOpen={onOpen} />,
        note: pace(objective),
        cells: QUARTERS.map((quarter) => cellsOf(objective, quarter)),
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
      <ViewHelp
        title={t('yearGrid.help.title')}
        items={HELP.map((part) => ({
          title: t(`yearGrid.help.${part}`),
          text: t(`yearGrid.help.${part}Text`),
        }))}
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
    </Stack>
  );
}
