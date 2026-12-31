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
  const counts = PATTERN_EXAMPLES[pattern];
  const percentText = (percent: number) => formatPercent(percent / 100, i18n.language);
  const minimum = { percent: percentText(GROUP_MINIMUM) };
  return (
    <Stack gap={3}>
      <Text as="h3" variant="title">
        {t(`patterns.guide.${pattern}.title`)}
      </Text>
      <Text as="p" tone="muted" variant="caption">
        {t(`patterns.guide.${pattern}.progress`)}
      </Text>
      <Stack gap={2} align="start">
        <StatusPill icon={Info}>{t('example.note')}</StatusPill>
      </Stack>
      <ListRow
        title={t(`patterns.guide.${pattern}.example`)}
        description={t(`patterns.guide.${pattern}.exampleBody`)}
        value={t('guide.result', { ...counts, percent: percentText(percentOf(counts) ?? 0) })}
      />
      <Text as="p" tone="muted" variant="caption">
        {t('patterns.guide.minimum', minimum)}
      </Text>
      <Text as="p" tone="muted" variant="caption">
        {t('patterns.guide.mark', minimum)}
      </Text>
    </Stack>
  );
}
