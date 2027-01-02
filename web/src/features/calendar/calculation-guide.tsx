import {
  DetailTable,
  type DetailTableRow,
  Stack,
  StatusPill,
  Tabs,
  TabsActions,
  Text,
  WeekTableFigure,
} from '@mikairo/ui';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HabitMark } from '@/features/calendar/habit-mark';
import {
  addCounts,
  type Counts,
  GROUP_MINIMUM,
  type Kind,
  percentOf,
} from '@/features/calendar/period-model';
import type { PeriodSize } from '@/features/calendar/use-trend';
import { weekExample } from '@/features/calendar/week-example';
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

/** Says that the figures of an explanation are made up. */
function ExampleNote() {
  const { t } = useTranslation('calendar');
  return <StatusPill icon={Info}>{t('example.note')}</StatusPill>;
}

/**
 * How the share of a day and of a week or a month is worked out for each frequency (R3, R4), with
 * made-up habits: what each one counts, and all of them added up.
 */
function Calculation({ size, kind }: { size: PeriodSize; kind?: Kind }) {
  const { t, i18n } = useTranslation('calendar');
  const rows = Object.entries<Counts>(EXAMPLES[size]);
  const rowOf = (id: string, key: string, counts: Counts): DetailTableRow => ({
    id,
    cells: {
      what: t(`${key}.title`),
      how: t(`${key}.body`),
      example: t('guide.result', {
        ...counts,
        percent: formatPercent((percentOf(counts) ?? 0) / 100, i18n.language),
      }),
    },
  });
  const notes = [
    ...(kind ? [kind] : (['build', 'quit'] as const)).map((each) => t(`guide.counts.${each}`)),
    t(`guide.${size}.note`),
    t(size === 'week' ? 'guide.week.days' : 'guide.blank'),
  ];
  return (
    <Stack gap={3}>
      <DetailTable
        caption={t(`guide.${size}.title`)}
        columns={[
          { id: 'what', header: t('guide.columns.what'), tone: 'strong', width: 'medium' },
          { id: 'how', header: t('guide.columns.how'), tone: 'muted' },
          { id: 'example', header: t('guide.columns.example'), align: 'end', width: 'fit' },
        ]}
        rows={[
          rowOf('day', 'guide.day', { met: 4, closed: 4 }),
          ...rows.map(([frequency, counts]) =>
            rowOf(frequency, `guide.${size}.${frequency}`, counts),
          ),
        ]}
        total={rowOf('all', 'guide.all', addCounts(rows.map(([, counts]) => counts)))}
      />
      {notes.map((note) => (
        <Text as="p" key={note} tone="muted" variant="caption">
          {note}
        </Text>
      ))}
    </Stack>
  );
}

/** What each icon and figure of the table of the week means. */
function IconGuide({ kind }: { kind: Kind }) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const locale = i18n.language;
  return (
    <DetailTable
      caption={t(`calendar:example.${kind}.title`)}
      showCaption
      columns={[
        { id: 'when', header: t('calendar:example.columns.when'), width: 'medium' },
        { id: 'value', header: t('calendar:example.columns.value'), width: 'medium' },
        {
          id: 'mark',
          header: t('calendar:example.columns.mark'),
          align: 'center',
          lead: true,
          width: 'fit',
        },
        {
          id: 'meaning',
          header: t('calendar:example.columns.meaning'),
          tone: 'strong',
          width: 'medium',
        },
        { id: 'description', header: t('calendar:example.columns.description'), tone: 'muted' },
      ]}
      rows={weekExample(kind, t, locale).map(({ mark, ...cells }, index) => ({
        id: String(index),
        cells: {
          ...cells,
          mark:
            typeof mark === 'number' ? (
              <WeekTableFigure locale={locale} value={mark} />
            ) : typeof mark === 'string' ? (
              mark
            ) : (
              <HabitMark mark={mark} label={cells.meaning} size="sm" />
            ),
        },
      }))}
    />
  );
}

/** What the info button of the month opens. */
export function MonthGuide() {
  const { t } = useTranslation('calendar');
  return (
    <Stack gap={3}>
      <Stack direction="horizontal" gap={2} align="center" justify="between" wrap>
        <Text as="h3" variant="title">
          {t('guide.month.title')}
        </Text>
        <ExampleNote />
      </Stack>
      <Calculation size="month" />
    </Stack>
  );
}

/** What the info button of the week opens: how its shares are worked out and what its icons mean. */
export function WeekGuide({ kind }: { kind: Kind }) {
  const { t } = useTranslation('calendar');
  const note = <TabsActions end={<ExampleNote />} />;
  return (
    <Tabs
      aria-label={t('guide.tabs.label')}
      invalidLabel={t('tabs.invalid')}
      items={[
        {
          value: 'how',
          label: t('guide.tabs.how'),
          panel: (
            <>
              {note}
              <Calculation size="week" kind={kind} />
            </>
          ),
        },
        {
          value: 'icons',
          label: t('guide.tabs.icons'),
          panel: (
            <>
              {note}
              <IconGuide kind={kind} />
            </>
          ),
        },
      ]}
    />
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
        <ExampleNote />
      </Stack>
      <DetailTable
        caption={title}
        columns={[
          { id: 'what', header: t('guide.columns.example'), tone: 'strong', width: 'medium' },
          { id: 'how', header: t('guide.columns.detail'), tone: 'muted' },
          { id: 'result', header: t('guide.columns.result'), align: 'end', width: 'fit' },
        ]}
        rows={[
          {
            id: 'example',
            cells: {
              what: example.title,
              how: example.body,
              result: t('guide.result', {
                ...example.counts,
                percent: formatPercent((percentOf(example.counts) ?? 0) / 100, i18n.language),
              }),
            },
          },
        ]}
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

/** How a card of the summary is worked out: the share of a kind of habit, or the days met. */
export function SummaryGuide({ size, card }: { size: PeriodSize; card: Kind | 'daysMet' }) {
  const { t, i18n } = useTranslation('calendar');
  if (card === 'daysMet') {
    const minimum = { percent: formatPercent(GROUP_MINIMUM / 100, i18n.language) };
    const due = 32;
    const counts = { met: Math.ceil((due * GROUP_MINIMUM) / 100), closed: due };
    return (
      <FigureGuide
        title={t('summary.guide.daysMet.title')}
        body={[
          t('summary.guide.daysMet.body', minimum),
          t('summary.guide.daysMet.number', minimum),
        ]}
        example={{
          title: t('summary.guide.daysMet.example'),
          body: t('summary.guide.daysMet.exampleBody', counts),
          counts,
        }}
        notes={[t('summary.guide.daysMet.closed')]}
      />
    );
  }
  return (
    <FigureGuide
      title={t(`summary.guide.${card}.title`)}
      body={[t('summary.guide.body'), t(`guide.counts.${card}`)]}
      example={{
        title: t('summary.guide.example'),
        body: t('summary.guide.exampleBody'),
        counts: { met: 9, closed: 12 },
      }}
      notes={[t('summary.guide.out'), t(`summary.guide.${size}Change`)]}
    />
  );
}
