import type { WeekTableExample, WeekTableExampleDay } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import type { Kind } from '@/features/calendar/period-model';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { formatNumber } from '@/shared/lib/format';

/**
 * The explanation under the week: every mark of the table on a made-up habit, and what each figure
 * means. It is the only legend, so a mark or a figure the table gains is added here.
 */
export function weekExample(
  kind: Kind,
  t: TFunction<['week', 'common', 'calendar', 'today']>,
  locale: string,
): WeekTableExample {
  const [monday, tuesday, wednesday, thursday, friday, saturday] = t('common:weekdays.long', {
    returnObjects: true,
  }) as string[];
  const amount = (count: number) => t(`calendar:example.${kind}.amount`, { count });
  const goal: WeekTableExampleDay = {
    when: monday ?? '',
    value: amount(kind === 'build' ? 20 : 10),
    status: 'goal-met',
    meaning: t(`common:${dayStatusLabelKey.target}`),
    description: t(`calendar:example.${kind}.why.goal`),
  };
  const days: WeekTableExampleDay[] = [
    goal,
    {
      when: tuesday ?? '',
      value: amount(kind === 'build' ? 12 : 25),
      status: 'min-met',
      meaning: t(`common:${dayStatusLabelKey.minimum}`),
      description: t(`calendar:example.${kind}.why.minimum`),
    },
    {
      when: wednesday ?? '',
      value: amount(kind === 'build' ? 5 : 45),
      status: 'missed',
      meaning: t(`common:${dayStatusLabelKey.failed}`),
      description: t(`calendar:example.${kind}.why.missed`),
    },
    {
      when: thursday ?? '',
      value: t('calendar:example.dayOff'),
      status: 'unscheduled',
      meaning: t(`common:${dayStatusLabelKey.not_due}`),
      description: t('calendar:example.why.notDue'),
    },
    {
      when: friday ?? '',
      value: t('calendar:example.shield'),
      status: 'protected',
      meaning: t(`common:${dayStatusLabelKey.protected}`),
      description: t(`calendar:example.${kind}.why.shield`),
    },
    // A habit to quit has its result from its first log of the day, so it is never in progress (R4).
    ...(kind === 'build'
      ? [
          {
            when: t('calendar:example.today'),
            value: amount(4),
            status: 'in-progress' as const,
            meaning: t('common:status.inProgress'),
            description: t('calendar:example.why.inProgress'),
          },
        ]
      : []),
    {
      when: t('calendar:example.today'),
      value: t('calendar:example.noLog'),
      status: 'pending',
      meaning: t(`common:${dayStatusLabelKey.pending}`),
      description: t(`calendar:example.${kind}.why.pending`),
    },
    {
      when: saturday ?? '',
      value: t('calendar:example.toCome'),
      meaning: t('common:status.scheduled'),
      description: t('calendar:example.why.scheduled'),
    },
    {
      when: t('calendar:example.byTimes'),
      value: t('calendar:example.noLog'),
      status: 'free',
      mark: t(`common:${dayStatusLabelKey.empty}`),
      meaning: t(`common:${dayStatusLabelKey.empty}`),
      description: t(`calendar:example.${kind}.why.free`),
    },
    {
      when: t('calendar:example.byTimes'),
      value: t(`calendar:example.${kind}.short`),
      status: 'in-progress',
      meaning: t('calendar:example.short'),
      description: t(`calendar:example.${kind}.why.short`),
    },
  ];
  return {
    note: t('calendar:example.note'),
    title: t(`calendar:example.${kind}.title`),
    columns: {
      when: t('calendar:example.columns.when'),
      mark: t('calendar:example.columns.mark'),
      value: t('calendar:example.columns.value'),
      meaning: t('calendar:example.columns.meaning'),
      description: t('calendar:example.columns.description'),
    },
    days,
    figures: {
      title: t('calendar:example.figures.title'),
      items: [
        { value: 75, meaning: t('calendar:example.figures.share') },
        { value: 0, meaning: t('calendar:example.figures.zero') },
        {
          value: `${formatNumber(5, locale)}/${formatNumber(7, locale)}`,
          meaning: t('calendar:example.figures.counter'),
        },
      ],
    },
  };
}
