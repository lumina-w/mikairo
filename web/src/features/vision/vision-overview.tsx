import {
  Button,
  CategoryDot,
  Chip,
  Disclosure,
  ListRow,
  Stack,
  StatusPill,
  Text,
  VisionCover,
} from '@mikairo/ui';
import { Pencil, TrendingDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import {
  DEFAULT_FILTERS,
  SUMMARY_FILTERS,
  SUMMARY_PARTS,
  summaryPartOf,
  type VisionFilters,
} from '@/features/vision/filter-matches';
import type { Vision, VisionOverview } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { yearExpected } from '@/features/vision/vision-pace';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** From this width of the window every area starts open. */
export const TABLET_QUERY = '(min-width: 48rem)';
/** How many decisions show before "See all". */
const DECISIONS = 3;
const DAY = { day: 'numeric', month: 'long' } as const;

const daysUntil = (date: LocalDate, today: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** The cover of a year: its phrase, the days left and its progress against the pace. */
export function YearCover({
  vision,
  today,
  editable,
  online,
}: {
  vision: Vision;
  today: LocalDate;
  editable: boolean;
  online: boolean;
}) {
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const { percent } = useVisionText();
  const { year } = vision;
  const starts = daysUntil(`${year}-01-01`, today);
  const left = daysUntil(`${year + 1}-01-01`, today);
  const expected = yearExpected(vision.objectives);
  const progress = percent(vision.progress_pct);
  // Only the year that is running has a pace to compare with.
  const running = starts <= 0 && left > 0;
  return (
    <VisionCover
      title={t('cover.title', { year })}
      {...(vision.phrase ? { phrase: vision.phrase } : {})}
      {...(vision.cover_url ? { image: vision.cover_url } : {})}
      {...(starts > 0
        ? { detail: t('cover.startsIn', { count: starts }) }
        : left > 0
          ? { detail: t('cover.daysLeft', { count: left }) }
          : {})}
      progress={vision.progress_pct}
      progressLabel={t('cover.progressLabel')}
      progressText={
        expected === null
          ? t('cover.nothingStarted')
          : running
            ? t('cover.pace', { progress, expected: percent(expected) })
            : t('cover.progress', { progress })
      }
      actions={
        editable ? (
          <Stack direction="horizontal">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={Pencil}
              {...blockedBy(online ? undefined : t('offlineReason'))}
              onClick={() => openForm(`/vision/edit?year=${year}`)}
            >
              {t('cover.edit')}
            </Button>
          </Stack>
        ) : undefined
      }
    />
  );
}

interface BlockProps {
  overview: VisionOverview;
  /** Shows the board with these filters. */
  onFilter: (filters: VisionFilters) => void;
}

/** The year in one line: how many go on pace, are behind, wait or are done. */
function Summary({
  overview: { counts },
  filters,
  onFilter,
}: BlockProps & { filters: VisionFilters }) {
  const { t } = useTranslation('vision');
  const chosen = summaryPartOf(filters);
  return (
    <Stack direction="horizontal" gap={2} wrap role="group" aria-label={t('overview.summary')}>
      {SUMMARY_PARTS.filter((part) => counts[part] > 0).map((part) => (
        <Chip
          key={part}
          size="sm"
          selected={part === chosen}
          onSelectedChange={(selected) =>
            onFilter({ ...DEFAULT_FILTERS, ...(selected ? SUMMARY_FILTERS[part] : {}) })
          }
        >
          {t(`overview.count.${part}`, { count: counts[part] })}
        </Chip>
      ))}
    </Stack>
  );
}

/** The objectives that ask for a decision, each with its reason and the way to decide it. */
function Decisions({ overview: { attention }, onFilter }: BlockProps) {
  const { t, i18n } = useTranslation('vision');
  const { percent, periodName } = useVisionText();
  const { areaOf } = useVisionAreas();
  const reason = (item: VisionOverview['attention'][number]) => {
    switch (item.reason) {
      case 'checkpoint_missed':
        return t('overview.reason.checkpoint_missed', {
          period: periodName({ span: 'quarter', number: item.quarter ?? 1 }),
        });
      case 'behind':
        return t('overview.reason.behind', {
          progress: percent(item.progress_pct),
          expected: percent(item.expected_pct),
        });
      default:
        return t(`overview.reason.${item.reason}`, {
          date: item.since ? formatLocalDate(item.since, i18n.language, DAY) : '',
        });
    }
  };
  return (
    <Stack as="section" gap={2} aria-labelledby="vision-decisions">
      <Text as="h2" id="vision-decisions" variant="heading3">
        {t('overview.decisions')}
      </Text>
      <Stack as="ul" gap={1} aria-labelledby="vision-decisions">
        {attention.slice(0, DECISIONS).map((item) => (
          <ListRow
            key={item.objective}
            as="li"
            divider
            leading={<CategoryDot color={areaOf(item.area).color} />}
            title={item.title}
            description={reason(item)}
            control="chevron"
            asChild
          >
            <Link
              to={
                item.reason === 'checkpoint_missed' && item.since
                  ? `/vision/review/${item.since.slice(0, 4)}/${item.quarter}?objective=${item.objective}`
                  : `/vision/objectives/${item.objective}`
              }
            />
          </ListRow>
        ))}
      </Stack>
      {attention.length > DECISIONS ? (
        <Stack direction="horizontal">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onFilter({ ...DEFAULT_FILTERS, board: ['active'], attention: ['pending'] })
            }
          >
            {t('overview.seeAll', { count: attention.length })}
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
}

/** The next dates of the year, one line per day. */
function ComingUp({ overview: { upcoming } }: Pick<BlockProps, 'overview'>) {
  const { t, i18n } = useTranslation('vision');
  const { periodName } = useVisionText();
  return (
    <Stack as="section" gap={2} aria-labelledby="vision-upcoming">
      <Text as="h2" id="vision-upcoming" variant="heading3">
        {t('overview.upcoming')}
      </Text>
      <Stack as="ul" gap={1} aria-labelledby="vision-upcoming">
        {upcoming.map(({ date, events }) => (
          <ListRow
            key={date}
            as="li"
            divider
            title={formatLocalDate(date, i18n.language, DAY)}
            description={events
              .map(({ kind, count, quarter, title }) =>
                kind !== 'quarter_opens' && count === 1 && title
                  ? t(`overview.eventOf.${kind}`, { title })
                  : t(`overview.event.${kind}`, {
                      count,
                      period: periodName({ span: 'quarter', number: quarter ?? 1 }),
                    }),
              )
              .join(' · ')}
          />
        ))}
      </Stack>
    </Stack>
  );
}

/** The eight areas with what each holds; one without objectives offers to add the first. */
function Areas({
  overview: { areas, year },
  editable,
  online,
  onFilter,
}: BlockProps & { editable: boolean; online: boolean }) {
  const { t } = useTranslation('vision');
  const { percent } = useVisionText();
  const { areaOf } = useVisionAreas();
  const openForm = useOpenForm();
  const wide = useMediaQuery(TABLET_QUERY);
  const [open, setOpen] = useState<boolean>();
  return (
    <Disclosure
      label={t('overview.areas')}
      headingLevel={2}
      open={open ?? wide}
      onOpenChange={setOpen}
    >
      <Stack as="ul" columns={2} gap={1} aria-label={t('overview.areas')}>
        {areas.map((item) => {
          const { key, name, color } = areaOf(item.area);
          const row = { as: 'li', title: name, leading: <CategoryDot color={color} /> } as const;
          const counts = (['active', 'planned', 'achieved'] as const).filter(
            (status) => item[status] > 0,
          );
          if (counts.length === 0)
            return editable && online ? (
              <ListRow
                key={key}
                {...row}
                description={t('overview.emptyAreaAdd')}
                control="chevron"
                onClick={() => openForm(`/vision/objectives/new?year=${year}&area=${key}`)}
              />
            ) : (
              <ListRow key={key} {...row} description={t('overview.emptyArea')} />
            );
          const held = counts
            .map((status) => t(`overview.areaCount.${status}`, { count: item[status] }))
            .join(', ');
          const pace =
            item.progress_pct === null || item.expected_pct === null
              ? undefined
              : t('card.pace', {
                  progress: percent(item.progress_pct),
                  expected: percent(item.expected_pct),
                });
          return (
            <ListRow
              key={key}
              {...row}
              description={pace ? `${held} · ${pace}` : held}
              {...(item.pace === 'behind'
                ? {
                    trailing: (
                      <StatusPill icon={TrendingDown} tone="warning">
                        {t('overview.behind')}
                      </StatusPill>
                    ),
                  }
                : {})}
              control="chevron"
              onClick={() => onFilter({ ...DEFAULT_FILTERS, area: [key] })}
            />
          );
        })}
      </Stack>
    </Disclosure>
  );
}

/**
 * The year at a glance (flow 28): how it goes in one line, what needs a decision, what comes next
 * and how each area goes. What it counts opens the board with those objectives.
 */
export function YearOverview({
  overview,
  filters,
  editable,
  online,
  onFilter,
}: BlockProps & { filters: VisionFilters; editable: boolean; online: boolean }) {
  const decide = overview.attention.length > 0;
  const next = overview.upcoming.length > 0;
  return (
    <Stack gap={5}>
      <Summary overview={overview} filters={filters} onFilter={onFilter} />
      {decide || next ? (
        <Stack gap={5} columns={decide && next ? 2 : 1}>
          {decide ? <Decisions overview={overview} onFilter={onFilter} /> : null}
          {next ? <ComingUp overview={overview} /> : null}
        </Stack>
      ) : null}
      <Areas overview={overview} editable={editable} online={online} onFilter={onFilter} />
    </Stack>
  );
}
