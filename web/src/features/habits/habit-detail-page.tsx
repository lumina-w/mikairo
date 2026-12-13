import { HabitMeta } from '@/shared/ui/molecules/habit-meta';
import { CardGrid } from '@/shared/ui/templates/card-grid';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { Inline } from '@/shared/ui/atoms/inline';
import { Stack } from '@/shared/ui/atoms/stack';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { HistoryGroup } from '@/shared/ui/organisms/history-group';
import { ContentSection } from '@/shared/ui/molecules/content-section';
import { Archive, Flame, Pencil, Trash2, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useCategories } from '@/features/categories/use-categories';
import { BrokenLinkNotice } from '@/features/integrations/broken-link-notice';
import { useOnline } from '@/shared/hooks/use-online';
import {
  addDaysLocal,
  formatInstant,
  formatLocalDate,
  todayIn,
  weekDates,
  weekInfo,
  weekStartFor,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { formatNumber, formatPercent, splitMinutes, unitSymbolKey } from '@/shared/lib/format';
import { Button } from '@/shared/ui/atoms/button';
import { KpiCard } from '@/shared/ui/molecules/kpi-card';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { heatLevel } from '@/shared/ui/organisms/heat-level';
import { Heatmap, type HeatCell } from '@/shared/ui/organisms/heatmap';
import { PlannedVsLogged } from '@/shared/ui/organisms/planned-vs-logged';
import { toast } from '@/shared/ui/organisms/toast-store';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import {
  nextMilestone,
  useHabitHistory,
  useHabitLogs,
  useHabitSessions,
  useHabitStats,
  type PeriodResult,
} from '@/features/habits/use-habit-detail';
import { useArchiveHabit, useDeleteHabit, useHabit } from '@/features/habits/use-habits';

const WEEKS = 26;

/** Habit detail (artboards 7a to 7c): KPIs, 26-week heatmap, planned versus logged, history and actions. */
export function HabitDetailPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation(['habitDetail', 'common', 'dashboard']);
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const habit = useHabit(id);
  const categories = useCategories();
  const timezone = me.data?.timezone ?? 'UTC';
  const today = todayIn(timezone);
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  const gridStart = weekStartFor(addDaysLocal(today, -7 * (WEEKS - 1)), weekStartDay);
  const history = useHabitHistory(id, gridStart, today);
  const quarter = useHabitStats(id, 'quarter');
  const week = useHabitStats(id, 'week');
  const historyFrom = addDaysLocal(today, -13);
  const logs = useHabitLogs(id, historyFrom, today);
  const sessions = useHabitSessions(id, historyFrom, today, habit.data?.link_type === 'calendar');
  const archive = useArchiveHabit();
  const remove = useDeleteHabit();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const locale = i18n.language;

  const weeks = useMemo<(HeatCell | null)[][]>(() => {
    const byDate = new Map<string, PeriodResult>();
    for (const result of history.data ?? []) {
      for (let date = result.period_start; date <= result.period_end; date = addDaysLocal(date, 1))
        byDate.set(date, result);
    }
    const minimum = habit.data?.minimum ?? 1;
    return Array.from({ length: WEEKS }, (_, w) =>
      weekDates(addDaysLocal(gridStart, w * 7)).map((date) => {
        if (date > today) return null;
        const result = byDate.get(date);
        const name = formatLocalDate(date, locale, {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        });
        if (!result) return { date, level: null, label: `${name}: ${t('heatmap.notScheduled')}` };
        const ratio = result.met_target
          ? 1
          : result.met_minimum
            ? 0.99
            : minimum > 0
              ? result.total_value / minimum
              : 0;
        const level = result.protected_by_freeze ? 3 : heatLevel(ratio);
        const status = result.met_minimum
          ? t('common:status.minMet')
          : result.protected_by_freeze
            ? t('common:status.protected')
            : t('common:status.missed');
        return {
          date,
          level,
          label: `${name}: ${status}`,
          tooltip: [name, status] as [string, string],
        };
      }),
    );
  }, [history.data, habit.data?.minimum, gridStart, today, locale, t]);

  if (habit.isPending) return <PageSkeleton />;
  if (habit.isError) throw habit.error;
  const data = habit.data;
  const category = categories.data?.find((c) => c.id === data.category);
  const unitKey = unitSymbolKey[data.unit];
  const unit = unitKey ? t(`common:units.${unitKey}`) : '';
  const next = nextMilestone(data.current_streak);
  const focus = week.data?.focus;
  const hours = (minutes: number) => {
    const { hours: h, minutes: m } = splitMinutes(minutes);
    return m ? `${h} h ${m} min` : `${h} h`;
  };

  const timeline = [
    ...(logs.data ?? [])
      .filter((log) => !log.is_deleted)
      .map((log) => ({
        id: log.id,
        date: log.local_date,
        at: log.client_created_at,
        label: log.negative_status
          ? t(`common:status.${log.negative_status === 'clean' ? 'cleanDay' : 'relapse'}`)
          : `${formatNumber(log.value ?? 0, locale)} ${unit}`.trim(),
        source: t('history.manual'),
      })),
    ...(sessions.data ?? [])
      .filter((s) => !s.is_deleted)
      .map((session) => ({
        id: session.id,
        date: session.started_at.slice(0, 10),
        at: session.started_at,
        label: hours(Math.round(session.focused_seconds / 60)),
        source: session.source === 'timer' ? t('history.session') : t('history.manual'),
      })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const grouped = new Map<string, typeof timeline>();
  for (const item of timeline) grouped.set(item.date, [...(grouped.get(item.date) ?? []), item]);

  return (
    <Page
      title={data.title}
      description={
        <HabitMeta
          category={category}
          linkLabel={
            data.link_type === 'calendar'
              ? (data.calendar_series_detail?.title ?? '')
              : t('link.free')
          }
        />
      }
      actions={
        <Button
          variant="outline"
          icon={<Pencil size={16} strokeWidth={1.75} aria-hidden="true" />}
          disabled={!online}
          onClick={() => void navigate(`/habits/${id}/edit`)}
        >
          {t('edit')}
        </Button>
      }
    >
      {data.calendar_link_broken ? (
        <BrokenLinkNotice habitId={data.id} habitTitle={data.title} />
      ) : null}
      <SplitLayout variant="detail">
        <Stack minWidth gap="6">
          <CardGrid variant="detail">
            <KpiCard
              label={t('kpi.current')}
              icon={Flame}
              value={t('common:units.days', { count: data.current_streak })}
            />
            <KpiCard
              label={t('kpi.best')}
              icon={Trophy}
              value={t('common:units.days', { count: data.best_streak })}
            />
            <KpiCard
              label={t('kpi.completion')}
              value={
                quarter.data?.compliance_rate == null
                  ? '—'
                  : formatPercent(quarter.data.compliance_rate, locale)
              }
              delta={
                quarter.data
                  ? `${formatLocalDate(quarter.data.range_start, locale, { day: 'numeric', month: 'short' })} – ${formatLocalDate(quarter.data.range_end, locale, { day: 'numeric', month: 'short' })}`
                  : undefined
              }
            />
            <KpiCard
              label={t('kpi.next')}
              value={next ? t('common:units.days', { count: next }) : '—'}
              delta={next ? t('kpi.remaining', { count: next - data.current_streak }) : undefined}
            />
          </CardGrid>
          <ContentSection id="heatmap-title" variant="card" title={t('heatmap.title')}>
            <Heatmap
              label={t('heatmap.title')}
              weeks={weeks}
              size="md"
              legend={{ less: t('heatmap.less'), more: t('heatmap.more') }}
            />
          </ContentSection>
          {data.link_type === 'calendar' && focus ? (
            <ContentSection
              id="planned-title"
              variant="card"
              title={t('planned.title', { number: weekInfo(today, weekStartDay).number })}
            >
              <PlannedVsLogged
                legend={{
                  planned: t('dashboard:charts.plannedLabel'),
                  session: t('dashboard:charts.session'),
                  manual: t('dashboard:charts.manual'),
                }}
                items={[
                  {
                    id: data.id,
                    name: data.title,
                    plannedMinutes: focus.planned_minutes,
                    sessionMinutes: focus.timer_minutes,
                    manualMinutes: focus.manual_minutes,
                    valueLabel: t('dashboard:charts.plannedValue', {
                      logged: hours(focus.timer_minutes + focus.manual_minutes),
                      planned: hours(focus.planned_minutes),
                    }),
                    caption: t('planned.split', {
                      session: hours(focus.timer_minutes),
                      manual: hours(focus.manual_minutes),
                    }),
                  },
                ]}
              />
            </ContentSection>
          ) : null}
        </Stack>
        <Stack minWidth gap="6">
          <ContentSection id="history-title" title={t('history.title')}>
            {timeline.length === 0 ? (
              <SupportingText size="sm">{t('noHistory')}</SupportingText>
            ) : null}
            {[...grouped.entries()].map(([date, items]) => (
              <HistoryGroup
                key={date}
                title={formatLocalDate(date, locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                })}
                items={items.map((item) => ({
                  id: item.id,
                  value: item.label,
                  detail: `${item.source} · ${formatInstant(item.at, timezone, locale, { hour: '2-digit', minute: '2-digit' })}`,
                }))}
              />
            ))}
          </ContentSection>
          <Inline variant="spaced">
            <Button
              variant="secondary"
              icon={<Archive size={16} strokeWidth={1.75} aria-hidden="true" />}
              disabled={!online}
              loading={archive.isPending}
              onClick={() =>
                void archive
                  .mutateAsync({ id, archive: data.status === 'active' })
                  .then(() =>
                    toast.success(data.status === 'active' ? t('archived') : t('unarchive')),
                  )
              }
            >
              {data.status === 'active' ? t('actions.archive') : t('unarchive')}
            </Button>
            <Button
              variant="dangerGhost"
              icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
              disabled={!online}
              onClick={() => setConfirmDelete(true)}
            >
              {t('actions.delete')}
            </Button>
          </Inline>
        </Stack>
      </SplitLayout>
      <ConfirmDialog
        open={confirmDelete}
        destructive
        title={t('deleteDialog.title', { habit: data.title })}
        body={t('deleteDialog.bodyNoCount')}
        confirmLabel={t('deleteDialog.confirm')}
        cancelLabel={t('deleteDialog.archiveInstead')}
        loading={remove.isPending}
        onCancel={() => {
          setConfirmDelete(false);
          if (data.status === 'active')
            void archive
              .mutateAsync({ id, archive: true })
              .then(() => toast.success(t('archived')));
        }}
        onConfirm={() =>
          void remove.mutateAsync(id).then(() => {
            toast.success(t('deleted'));
            void navigate('/today', { replace: true });
          })
        }
      />
    </Page>
  );
}
