import type { TFunction } from 'i18next';
import type { Mark } from '@/features/calendar/habit-mark';
import type { Kind } from '@/features/calendar/period-model';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { formatNumber } from '@/shared/lib/format';

/** One mark or figure of the table, on a made-up case. */
export interface ExampleRow {
  when: string;
  value: string;
  /** A mark, a share on its level or a counter. */
  mark: Mark | number | string;
  meaning: string;
  description: string;
}

/**
 * What each icon and figure of the week means, each on a made-up case. It is the only legend, so a
 * mark or a figure the table gains is added here.
 */
export function weekExample(
  kind: Kind,
  t: TFunction<['week', 'common', 'calendar', 'today']>,
  locale: string,
): ExampleRow[] {
  const [monday, tuesday, wednesday, thursday, friday, saturday] = t('common:weekdays.long', {
    returnObjects: true,
  }) as string[];
  const amount = (count: number) => t(`calendar:example.${kind}.amount`, { count });
  return [
    {
      when: monday ?? '',
      value: amount(kind === 'build' ? 20 : 10),
      mark: { status: 'goal-met' },
      meaning: t(`common:${dayStatusLabelKey.target}`),
      description: t(`calendar:example.${kind}.why.goal`),
    },
    {
      when: tuesday ?? '',
      value: amount(kind === 'build' ? 12 : 25),
      mark: { status: 'min-met' },
      meaning: t(`common:${dayStatusLabelKey.minimum}`),
      description: t(`calendar:example.${kind}.why.minimum`),
    },
    {
      when: wednesday ?? '',
      value: amount(kind === 'build' ? 5 : 45),
      mark: { status: kind === 'build' ? 'missed' : 'over-limit' },
      meaning: t(`common:${dayStatusLabelKey.failed}`),
      description: t(`calendar:example.${kind}.why.missed`),
    },
    {
      when: thursday ?? '',
      value: t('calendar:example.dayOff'),
      mark: { type: 'unscheduled' },
      meaning: t(`common:${dayStatusLabelKey.not_due}`),
      description: t('calendar:example.why.notDue'),
    },
    {
      when: friday ?? '',
      value: t('calendar:example.shield'),
      mark: { status: 'protected' },
      meaning: t(`common:${dayStatusLabelKey.protected}`),
      description: t(`calendar:example.${kind}.why.shield`),
    },
    // A habit to quit has its result from its first log of the day, so it is never in progress (R4).
    ...(kind === 'build'
      ? [
          {
            when: t('calendar:example.today'),
            value: amount(4),
            mark: { status: 'in-progress' as const },
            meaning: t('common:status.inProgress'),
            description: t('calendar:example.why.inProgress'),
          },
        ]
      : []),
    {
      when: t('calendar:example.today'),
      value: t('calendar:example.noLog'),
      mark: { status: 'pending' },
      meaning: t(`common:${dayStatusLabelKey.pending}`),
      description: t(`calendar:example.${kind}.why.pending`),
    },
    {
      when: saturday ?? '',
      value: t('calendar:example.toCome'),
      mark: { type: 'scheduled' },
      meaning: t('common:status.scheduled'),
      description: t('calendar:example.why.scheduled'),
    },
    {
      when: t('calendar:example.byTimes'),
      value: t('calendar:example.noLog'),
      mark: { type: 'free' },
      meaning: t(`common:${dayStatusLabelKey.empty}`),
      description: t(`calendar:example.${kind}.why.free`),
    },
    {
      when: t('calendar:example.byTimes'),
      value: t(`calendar:example.${kind}.short`),
      // Over its limit, a habit to quit is missed; one to build is only not enough (R3, R4).
      mark: { status: kind === 'build' ? 'in-progress' : 'over-limit' },
      meaning:
        kind === 'build'
          ? t('calendar:example.short')
          : t(`common:${dayStatusLabelKey.failed}`),
      description: t(`calendar:example.${kind}.why.short`),
    },
    ...(['share', 'zero', 'counter'] as const).map((figure) => ({
      when: t(`calendar:example.figures.${figure}.when`),
      value: t(`calendar:example.figures.${figure}.value`),
      mark: { share: 75, zero: 0, counter: `${formatNumber(5, locale)}/${formatNumber(7, locale)}` }[
        figure
      ],
      meaning: t(`calendar:example.figures.${figure}.meaning`),
      description: t(`calendar:example.figures.${figure}.description`),
    })),
  ];
}
