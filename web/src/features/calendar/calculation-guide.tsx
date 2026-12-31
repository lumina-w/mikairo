import { ListRow, Stack, StatusPill, Text } from '@mikairo/ui';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  addCounts,
  type Counts,
  GROUP_MINIMUM,
  type Kind,
  percentOf,
} from '@/features/calendar/period-model';
import type { PeriodSize } from '@/features/calendar/use-trend';
import { formatPercent } from '@/shared/lib/format';

/** A made-up habit of each frequency: what it met over what it had to, once its period closed. */
const EXAMPLES = {
  week: {
    daily: { met: 6, closed: 7 },
    chosenDays: { met: 2, closed: 3 },
    weeklyTimes: { met: 2, closed: 3 },
  },
  month: {
    daily: { met: 28, closed: 31 },
    chosenDays: { met: 12, closed: 13 },
    weeklyTimes: { met: 10, closed: 12 },
    monthlyTimes: { met: 6, closed: 8 },
  },
} satisfies Record<PeriodSize, Record<string, Counts>>;

/**
 * How the share of a week or a month is worked out for each frequency (R3, R4), with made-up
 * habits: what each one counts, and all of them added up. The info button of the table or the grid
 * opens it.
 */
export function CalculationGuide({ size, kind }: { size: PeriodSize; kind?: Kind }) {
  const { t, i18n } = useTranslation('calendar');
  const rows = Object.entries<Counts>(EXAMPLES[size]);
  const result = (counts: Counts) =>
    t('guide.result', {
      ...counts,
      percent: formatPercent((percentOf(counts) ?? 0) / 100, i18n.language),
    });
  return (
    <Stack gap={3}>
      <Stack gap={2} align="start">
        <StatusPill icon={Info}>{t('example.note')}</StatusPill>
        <Text as="h3" variant="title">
          {t(`guide.${size}.title`)}
        </Text>
      </Stack>
      <ListRow
        title={t('guide.day.title')}
        description={t('guide.day.body')}
        value={result({ met: 4, closed: 4 })}
      />
      {(kind ? [kind] : (['build', 'quit'] as const)).map((each) => (
        <Text as="p" key={each} tone="muted" variant="caption">
          {t(`guide.counts.${each}`)}
        </Text>
      ))}
      <Stack as="ul" gap={2}>
        {rows.map(([frequency, counts]) => (
          <ListRow
            as="li"
            divider
            key={frequency}
            title={t(`guide.${size}.${frequency}.title`)}
            description={t(`guide.${size}.${frequency}.body`)}
            value={result(counts)}
          />
        ))}
        <ListRow
          as="li"
          title={t('guide.all.title')}
          description={t('guide.all.body')}
          value={result(addCounts(rows.map(([, counts]) => counts)))}
        />
      </Stack>
      <Text as="p" tone="muted" variant="caption">
        {t(`guide.${size}.note`)}
      </Text>
      {size === 'week' ? (
        <Text as="p" tone="muted" variant="caption">
          {t('guide.week.zero')}
        </Text>
      ) : null}
    </Stack>
  );
}

/** One figure explained: how it is worked out, a made-up case and what else to know. */
function FigureGuide({
  title,
  body,
  example,
  notes,
}: {
  title: string;
  body: readonly string[];
  example: { title: string; body: string; counts: Counts };
  notes: readonly string[];
}) {
  const { t, i18n } = useTranslation('calendar');
  const text = (paragraph: string) => (
    <Text as="p" key={paragraph} tone="muted" variant="caption">
      {paragraph}
    </Text>
  );
  return (
    <Stack gap={3}>
      <Text as="h3" variant="title">
        {title}
      </Text>
      {body.map(text)}
      <Stack gap={2} align="start">
        <StatusPill icon={Info}>{t('example.note')}</StatusPill>
      </Stack>
      <ListRow
        title={example.title}
        description={example.body}
        value={t('guide.result', {
          ...example.counts,
          percent: formatPercent((percentOf(example.counts) ?? 0) / 100, i18n.language),
        })}
      />
      {notes.map(text)}
    </Stack>
  );
}

const PATTERN_EXAMPLES = {
  weekday: { met: 10, closed: 12 },
  area: { met: 36, closed: 42 },
} satisfies Record<string, Counts>;

/**
 * How the bars of a day of the week or of a life area are worked out, with made-up counts, and
 * where their minimum comes from: the rule of several habits together (R29).
 */
export function PatternGuide({ pattern }: { pattern: keyof typeof PATTERN_EXAMPLES }) {
  const { t, i18n } = useTranslation('calendar');
  const minimum = { percent: formatPercent(GROUP_MINIMUM / 100, i18n.language) };
  return (
    <FigureGuide
      title={t(`patterns.guide.${pattern}.title`)}
      body={[t(`patterns.guide.${pattern}.progress`)]}
      example={{
        title: t(`patterns.guide.${pattern}.example`),
        body: t(`patterns.guide.${pattern}.exampleBody`),
        counts: PATTERN_EXAMPLES[pattern],
      }}
      notes={[t('patterns.guide.minimum', minimum), t('patterns.guide.mark', minimum)]}
    />
  );
}

const TREND_EXAMPLES = {
  week: { met: 19, closed: 21 },
  month: { met: 81, closed: 90 },
} satisfies Record<PeriodSize, Counts>;

/** What each point of a trend chart adds up, its span of time and its minimum (R29). */
export function TrendGuide({ size, kind }: { size: PeriodSize; kind: Kind }) {
  const { t, i18n } = useTranslation('calendar');
  return (
    <FigureGuide
      title={t('trend.guide.title')}
      body={[
        t(`trend.guide.${size}.span`),
        t(`trend.guide.${size}.point`),
        t(`guide.counts.${kind}`),
      ]}
      example={{
        title: t(`trend.guide.${size}.example`),
        body: t(`trend.guide.${size}.exampleBody`),
        counts: TREND_EXAMPLES[size],
      }}
      notes={[
        t('trend.guide.minimum', { percent: formatPercent(GROUP_MINIMUM / 100, i18n.language) }),
        t(`trend.guide.${size}.running`),
      ]}
    />
  );
}

/** How a card of the summary is worked out: the share of a kind of habit, or the full days. */
export function SummaryGuide({ size, card }: { size: PeriodSize; card: Kind | 'fullDays' }) {
  const { t } = useTranslation('calendar');
  const full = card === 'fullDays';
  return (
    <FigureGuide
      title={t(`summary.guide.${card}.title`)}
      body={
        full
          ? [t('summary.guide.fullDays.body'), t('summary.guide.fullDays.number')]
          : [t('summary.guide.body'), t(`guide.counts.${card}`)]
      }
      example={{
        title: t(full ? 'summary.guide.fullDays.example' : 'summary.guide.example'),
        body: t(full ? 'summary.guide.fullDays.exampleBody' : 'summary.guide.exampleBody'),
        counts: full ? { met: 4, closed: 4 } : { met: 9, closed: 12 },
      }}
      notes={
        full
          ? [t('summary.guide.fullDays.closed')]
          : [t('summary.guide.out'), t(`summary.guide.${size}Change`)]
      }
    />
  );
}
