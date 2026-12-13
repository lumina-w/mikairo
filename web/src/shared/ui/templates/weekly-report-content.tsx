import { CalendarDays, Check, CheckCheck, TrendingUp, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { components } from '@/shared/api/schema.gen';
import {
  addDaysLocal,
  formatLocalDate,
  weekInfo,
  weekRangeParts,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { formatNumber, formatPercent, splitMinutes, unitSymbolKey } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { habitVerdict, reportDaysRatio, type HabitVerdict } from '@/shared/lib/report-presentation';
import { Button, IconButton } from '@/shared/ui/atoms/button';
import { ProgressRing } from '@/shared/ui/atoms/progress-ring';
import { PlannedVsLogged } from '@/shared/ui/organisms/planned-vs-logged';

type WeeklyReportHabit = components['schemas']['WeeklyReportHabit'];

const verdictStyle: Record<HabitVerdict, { tile: string; text: string; icon: typeof Check }> = {
  goal: { tile: 'bg-achieve text-achieve-on', text: 'text-success-text', icon: CheckCheck },
  clean: { tile: 'bg-achieve text-achieve-on', text: 'text-success-text', icon: CheckCheck },
  met: { tile: 'bg-success-soft text-success-text', text: 'text-success-text', icon: Check },
  near: { tile: 'bg-warning-soft text-warning-text', text: 'text-warning-text', icon: TrendingUp },
};

export function WeeklyReportContent({
  report,
  locale,
  weekStartDay,
  onToday,
  onDashboard,
}: {
  report: components['schemas']['WeeklyReport'];
  locale: string;
  weekStartDay: WeekStartDay;
  onToday: () => void;
  onDashboard: () => void;
}) {
  const { t } = useTranslation(['report', 'common', 'dashboard']);
  const { week_start, week_end, week_number, payload } = report;
  const { summary, habits } = payload;
  const ratio = summary.habits_due > 0 ? summary.habits_met / summary.habits_due : 0;
  const daysRatio = reportDaysRatio(summary);
  const hours = (minutes: number) => {
    const { hours: h, minutes: m } = splitMinutes(minutes);
    return m ? `${String(h)} h ${String(m)}` : `${String(h)} h`;
  };
  const amount = (habit: WeeklyReportHabit, value: number | null) => {
    if (value === null) return '';
    const key = unitSymbolKey[habit.unit];
    return `${formatNumber(value, locale)}${key ? ` ${t(`common:units.${key}`)}` : ''}`;
  };
  const lineOf = (habit: WeeklyReportHabit, verdict: HabitVerdict) => {
    const parts: string[] = [];
    if (habit.kind === 'negative') {
      parts.push(
        t('byHabit.cleanDays', { done: habit.clean_days ?? 0, total: habit.due_days ?? 0 }),
      );
    } else if (habit.daily_average !== null) {
      parts.push(
        t('byHabit.quantity', {
          min: amount(habit, habit.minimum),
          avg: amount(habit, habit.daily_average),
        }),
      );
    } else {
      parts.push(
        t('byHabit.quantityTotal', {
          min: amount(habit, habit.minimum),
          total: amount(habit, habit.total_value),
        }),
      );
    }
    if (habit.protected_by_freeze) parts.push(t('byHabit.protected'));
    if (verdict === 'near') parts.push(t('byHabit.nearMiss'));
    return parts.join(' ');
  };
  const verdictLabel = (habit: WeeklyReportHabit, verdict: HabitVerdict) =>
    habit.kind === 'negative'
      ? `${String(habit.clean_days ?? 0)}/${String(habit.due_days ?? 0)}`
      : verdict === 'goal'
        ? t('byHabit.goal')
        : verdict === 'met'
          ? t('byHabit.met')
          : t('byHabit.onTrack');
  const planned = habits.filter((habit) => habit.focus !== null);
  const closingDay = formatLocalDate(week_end, locale, { weekday: 'long' });
  const nextWeek = weekInfo(addDaysLocal(week_start, 7), weekStartDay).number;

  return (
    <>
      <div className="grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-primary-soft px-2.5 text-xs font-semibold whitespace-nowrap text-primary-soft-text">
              <CalendarDays size={14} strokeWidth={1.75} aria-hidden="true" />
              {t('closing', {
                day: closingDay.charAt(0).toLocaleUpperCase(locale) + closingDay.slice(1),
                date: formatLocalDate(week_end, locale, { day: 'numeric', month: 'short' }),
              })}
            </span>
            <IconButton label={t('close')} className="-mr-2.5" onClick={onToday}>
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          </div>
          <div className="flex flex-col gap-1.5">
            {/* The sr-only page h1 carries this title; the visible copy follows the design order. */}
            <p aria-hidden="true" className="font-display text-3xl font-bold text-ink">
              {t('title', { number: week_number })}
            </p>
            <p className="text-md text-ink-2">
              {t('common:header.weekRange', weekRangeParts(week_start, week_end, locale))}
            </p>
          </div>
          <section className="flex items-center gap-4 rounded-card border border-border bg-surface p-4.5">
            <div className="relative flex-none">
              <ProgressRing ratio={ratio} size={88} stroke={9} />
              <span className="absolute inset-0 grid place-items-center text-xl font-semibold text-ink tabular-nums">
                {formatPercent(ratio, locale)}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-md font-semibold text-ink">
                {t('summary.habitsMet', { done: summary.habits_met, total: summary.habits_due })}
              </p>
              {daysRatio !== null ? (
                <p className="text-sm text-ink-2">
                  {t('summary.body', { percent: formatPercent(daysRatio, locale) })}
                </p>
              ) : null}
            </div>
          </section>
          <dl className="grid grid-cols-3 gap-2">
            <div className="flex min-w-0 flex-col gap-0.5 rounded-card bg-gold-soft p-3">
              <dt className="text-2xs font-medium text-gold-text">{t('stats.coins')}</dt>
              <dd className="text-xl font-semibold text-ink tabular-nums">
                +{formatNumber(summary.coins_earned, locale, 0)}
              </dd>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5 rounded-card bg-ember-soft p-3">
              <dt className="text-2xs font-medium text-ember-text">{t('stats.focus')}</dt>
              <dd className="text-xl font-semibold text-ink tabular-nums">
                {hours(summary.timer_minutes + summary.manual_minutes)}
              </dd>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5 rounded-card bg-primary-soft p-3">
              <dt className="text-2xs font-medium text-primary-soft-text">
                {t('stats.bestStreak')}
              </dt>
              <dd className="text-xl font-semibold text-ink tabular-nums">
                {t('stats.bestStreakValue', { count: summary.best_streak })}
              </dd>
            </div>
          </dl>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <section className="flex flex-col gap-2.5" aria-labelledby="report-habits">
            <h2 id="report-habits" className="font-display text-lg font-bold text-ink">
              {t('byHabit.title')}
            </h2>
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {habits.map((habit) => {
                const verdict = habitVerdict(habit);
                const style = verdictStyle[verdict];
                const Icon = style.icon;
                return (
                  <li key={habit.habit} className="flex items-start gap-3 px-3.5 py-3">
                    <span
                      className={cn(
                        'mt-px flex size-7 flex-none items-center justify-center rounded-control',
                        style.tile,
                      )}
                    >
                      <Icon size={15} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-semibold text-ink">{habit.title}</span>
                      <span className="text-caption text-ink-2">{lineOf(habit, verdict)}</span>
                    </div>
                    <span
                      className={cn(
                        'pt-0.5 text-xs font-semibold whitespace-nowrap tabular-nums',
                        style.text,
                      )}
                    >
                      {verdictLabel(habit, verdict)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
          {planned.length ? (
            <section className="flex flex-col gap-2.5" aria-labelledby="report-planned">
              <h2 id="report-planned" className="font-display text-lg font-bold text-ink">
                {t('planned.title')}
              </h2>
              <div className="rounded-card border border-border bg-surface p-3.5">
                <PlannedVsLogged
                  legend={{
                    planned: t('dashboard:charts.plannedLabel'),
                    session: t('dashboard:charts.session'),
                    manual: t('dashboard:charts.manual'),
                  }}
                  items={planned.map((habit) => {
                    const focus = habit.focus ?? {
                      planned_minutes: 0,
                      timer_minutes: 0,
                      manual_minutes: 0,
                    };
                    return {
                      id: habit.habit,
                      name: habit.title,
                      plannedMinutes: focus.planned_minutes,
                      sessionMinutes: focus.timer_minutes,
                      manualMinutes: focus.manual_minutes,
                      valueLabel: t('dashboard:charts.plannedValue', {
                        logged: hours(focus.timer_minutes + focus.manual_minutes),
                        planned: hours(focus.planned_minutes),
                      }),
                      caption: `${hours(focus.timer_minutes)} ${t('dashboard:charts.session').toLowerCase()} · ${hours(focus.manual_minutes)} ${t('dashboard:charts.manual').toLowerCase()}`,
                    };
                  })}
                />
              </div>
            </section>
          ) : null}
          <div className="flex flex-col gap-2">
            <Button size={52} onClick={onToday}>
              {t('actions.startNext', { number: nextWeek })}
            </Button>
            <Button size={48} variant="secondary" onClick={onDashboard}>
              {t('actions.dashboard')}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
