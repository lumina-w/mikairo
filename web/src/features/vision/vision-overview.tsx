import { Button, CategoryDot, ListRow, Stack, Text, VisionCover } from '@mikairo/ui';
import { BookOpenCheck, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { PENDING, type VisionFilters, withQuick } from '@/features/vision/filter-matches';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import { reviewAddress } from '@/features/vision/review-address';
import { ReviewLink } from '@/features/vision/review-link';
import { hasBalance } from '@/features/vision/use-balance';
import type { Vision, VisionOverview } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { yearExpected } from '@/features/vision/vision-pace';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** How many decisions show before "See all", and how many dates. */
const SHOWN = 2;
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
  const navigate = useNavigate();
  const { percent } = useVisionText();
  const { year } = vision;
  const closing = hasBalance(year, today) && vision.objectives.length > 0;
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
        editable || closing ? (
          <Stack direction="horizontal" gap={2} wrap>
            {editable ? (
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
            ) : null}
            {closing ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={BookOpenCheck}
                onClick={() => void navigate(`/vision/${year}/balance`)}
              >
                {t('balance.open')}
              </Button>
            ) : null}
          </Stack>
        ) : undefined
      }
    />
  );
}

interface OverviewProps {
  overview: VisionOverview;
  /** Shows the board with these filters. */
  onFilter: (filters: VisionFilters) => void;
  /** Shows the summary of an objective. */
  onOpen: (objective: OpenedObjective) => void;
}

/** The objectives that ask for a decision, each with its reason and the way to decide it. */
function Decisions({ overview: { attention }, onFilter, onOpen }: OverviewProps) {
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
      <Text as="h2" id="vision-decisions" variant="eyebrow" tone="muted">
        {t('overview.decisions')}
      </Text>
      <Stack as="ul" gap={1} aria-labelledby="vision-decisions">
        {attention.slice(0, SHOWN).map((item) => (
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
            {item.reason === 'checkpoint_missed' && item.since ? (
              <ReviewLink
                to={reviewAddress(item.since.slice(0, 4), item.quarter ?? 1, item.objective)}
              />
            ) : (
              <ObjectiveLink
                objective={{ id: item.objective, title: item.title }}
                onOpen={onOpen}
              />
            )}
          </ListRow>
        ))}
      </Stack>
      {attention.length > SHOWN ? (
        <Stack direction="horizontal">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onFilter(withQuick({}, PENDING))}
          >
            {t('overview.seeAll', { count: attention.length })}
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
}

/** The next dates of the year, one line per day. */
function ComingUp({ overview: { upcoming } }: Pick<OverviewProps, 'overview'>) {
  const { t, i18n } = useTranslation('vision');
  const { periodName } = useVisionText();
  return (
    <Stack as="section" gap={2} aria-labelledby="vision-upcoming">
      <Text as="h2" id="vision-upcoming" variant="eyebrow" tone="muted">
        {t('overview.upcoming')}
      </Text>
      <Stack as="ul" gap={1} aria-labelledby="vision-upcoming">
        {upcoming.slice(0, SHOWN).map(({ date, events }) => (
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

/**
 * The year at a glance (flow 28), over the views: what needs a decision and what comes next. What
 * filters the board is on the board, and how each area goes is in the Year view.
 */
export function YearOverview({ overview, onFilter, onOpen }: OverviewProps) {
  const decide = overview.attention.length > 0;
  const next = overview.upcoming.length > 0;
  if (!decide && !next) return null;
  return (
    <Stack gap={5} columns={decide && next ? 2 : 1}>
      {decide ? <Decisions overview={overview} onFilter={onFilter} onOpen={onOpen} /> : null}
      {next ? <ComingUp overview={overview} /> : null}
    </Stack>
  );
}
