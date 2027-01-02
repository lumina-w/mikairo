import { Button, Card, PlannedVsLogged, Stack, SummaryCard, Text } from '@mikairo/ui';
import { List } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type SessionWeek, timeText } from '@/features/sessions/session-week';
import { WeekDialog, type WeekGroup } from '@/features/sessions/week-dialog';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate, type LocalDate, todayIn } from '@/shared/lib/dates';
import { capitalizeFirst, formatPercent } from '@/shared/lib/format';

type FocusSession = components['schemas']['FocusSession'];

const CHARTS = ['habit', 'day'] as const;
type Chart = (typeof CHARTS)[number];

/**
 * The week of the account so far (flow 16): the sessions done of the scheduled ones, the focused
 * time of the planned one, and the same time by habit and by day. Longer periods are in Reports.
 */
export function WeekInsights({
  week,
  sessions,
  titleOf,
  now,
  timeZone,
}: {
  week: SessionWeek;
  sessions: readonly FocusSession[];
  titleOf: (habitId: string) => string;
  now: number;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation('sessions');
  const locale = i18n.language;
  const baseId = useId();
  const [open, setOpen] = useState<Chart>();
  const total = week.blocks.length;
  const { done, missed, focusedMinutes, scheduledMinutes } = week;
  const write = (minutes: number) => timeText(minutes, locale);
  const dayName = (day: LocalDate) =>
    capitalizeFirst(formatLocalDate(day, locale, { weekday: 'long', day: 'numeric' }), locale);
  const charts = {
    habit: week.byHabit.map((time) => ({ ...time, label: titleOf(time.id) })),
    day: week.byDay.map((time) => ({ ...time, label: dayName(time.id) })),
  };
  const groups: Record<Chart, WeekGroup[]> = {
    habit: charts.habit.map(({ id, label }) => ({
      id,
      title: label,
      habit: id,
      blocks: week.blocks.filter((block) => block.habits.includes(id)),
    })),
    day: charts.day.map(({ id, label }) => ({
      id,
      title: label,
      blocks: week.blocks.filter((block) => todayIn(timeZone, new Date(block.start_at)) === id),
    })),
  };

  return (
    <Stack gap={3}>
      {total > 0 ? (
        <SummaryCard
          headingLevel={2}
          title={t('week.title')}
          value={t('week.done', { done, count: total })}
          detail={missed > 0 ? t('week.missed', { count: missed }) : t('week.noneMissed')}
          progress={{ value: done / total, text: formatPercent(done / total, locale) }}
          breakdown={[
            {
              id: 'time',
              label: t('week.time'),
              // Time past the plan fills the bar; its words keep the real figure.
              done: Math.min(focusedMinutes, scheduledMinutes),
              total: Math.max(1, scheduledMinutes),
              valueText: t('week.of', {
                focused: write(focusedMinutes),
                planned: write(scheduledMinutes),
              }),
            },
          ]}
        />
      ) : (
        <Stack as="section" gap={1} aria-labelledby={`${baseId}-week`}>
          <Text as="h2" variant="title" id={`${baseId}-week`}>
            {t('week.title')}
          </Text>
          <Text tone="muted">{t('week.empty')}</Text>
        </Stack>
      )}
      {charts.habit.length > 0 ? (
        <Stack columns={2} gap={3}>
          {CHARTS.map((chart) => (
            <Card key={chart} as="section" aria-labelledby={`${baseId}-${chart}`}>
              <Stack gap={3}>
                <Text as="h3" variant="title" id={`${baseId}-${chart}`}>
                  {t(`week.charts.${chart}.title`)}
                </Text>
                <PlannedVsLogged
                  items={charts[chart]}
                  label={t(`week.charts.${chart}.label`)}
                  nameHeader={t(`week.charts.${chart}.name`)}
                  locale={locale}
                  focusedLabel={t('week.focused')}
                  scheduledLabel={t('week.planned')}
                  formatMinutes={write}
                  valueText={(focused, planned) => t('week.of', { focused, planned })}
                />
                <Stack direction="horizontal" justify="end">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={List}
                    aria-label={t(`week.charts.${chart}.detail`)}
                    onClick={() => setOpen(chart)}
                  >
                    {t('week.detail')}
                  </Button>
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      ) : null}
      {open ? (
        <WeekDialog
          title={t(`week.charts.${open}.title`)}
          groups={groups[open]}
          sessions={sessions}
          now={now}
          timeZone={timeZone}
          onClose={() => setOpen(undefined)}
        />
      ) : null}
    </Stack>
  );
}
