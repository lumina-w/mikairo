import { RequiredNote } from '@/shared/ui/atoms/required-note';
import { Card } from '@/shared/ui/atoms/card';
import { Note } from '@/shared/ui/atoms/note';
import { FieldLabel } from '@/shared/ui/atoms/field-label';
import { Inline } from '@/shared/ui/atoms/inline';
import { Stack } from '@/shared/ui/atoms/stack';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { SideColumn } from '@/shared/ui/templates/side-column';
import { SessionCalendarBlock } from '@/shared/ui/organisms/session-calendar-block';
import { FieldGroup } from '@/shared/ui/molecules/field-group';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { useQuery } from '@tanstack/react-query';
import { fromZonedTime } from 'date-fns-tz';
import { Clock, Play, Timer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useHabits } from '@/features/habits/use-habits';
import {
  useCalendarIntegration,
  useConnectGoogleCalendar,
} from '@/features/integrations/use-calendar';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';
import {
  addDaysLocal,
  formatInstant,
  todayIn,
  weekStartFor,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { splitMinutes } from '@/shared/lib/format';
import { writeLocal } from '@/shared/offline/outbox';
import { Button } from '@/shared/ui/atoms/button';
import { Chip } from '@/shared/ui/atoms/chip';
import {
  SessionsLockedCalendarIllustration,
  EmptySessionsIllustration,
} from '@/shared/ui/atoms/svg.gen';
import { Banner } from '@/shared/ui/molecules/banner';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { RadioCard } from '@/shared/ui/molecules/radio-card';
import { SelectField } from '@/shared/ui/molecules/select-field';
import { Stepper } from '@/shared/ui/molecules/stepper';
import { TextAreaField, TextField } from '@/shared/ui/molecules/text-field';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { toast } from '@/shared/ui/organisms/toast-store';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { useSessionStore } from '@/features/sessions/session-store';
import { plannedEnd, type TimerConfig } from '@/features/sessions/timer';
import { useFocusPresets } from '@/features/sessions/use-presets';
import type { Habit } from '@/features/habits/use-habits';

/** R15 preconditions checked on the client too; the server answers the same codes. */
function unavailableReason(habit: Habit): 'unitNotTime' | 'linkBroken' | null {
  if (habit.calendar_link_broken) return 'linkBroken';
  if (habit.unit !== 'minutes' && habit.unit !== 'hours') return 'unitNotTime';
  return null;
}

function duration(minutes: number): string {
  const { hours, minutes: m } = splitMinutes(minutes);
  return hours ? `${hours} h ${m ? `${m} min` : ''}`.trim() : `${m} min`;
}

/** Sessions start (1f, 1k, 8a), history of today and this week, and the manual log sheet. */
export function SessionsPage() {
  const { t, i18n } = useTranslation(['sessions', 'common', 'settings']);
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const online = useOnline();
  const me = useMe();
  const integration = useCalendarIntegration();
  const connect = useConnectGoogleCalendar();
  const connected = integration.data?.connected === true;
  const habits = useHabits({ status: 'active', link_type: 'calendar' });
  const presets = useFocusPresets();
  const active = useSessionStore((store) => store.active);
  const start = useSessionStore((store) => store.start);
  const timezone = me.data?.timezone ?? 'UTC';
  const locale = i18n.language;
  const today = todayIn(timezone);
  const weekStart = weekStartFor(today, (me.data?.week_start_day ?? 0) as WeekStartDay);
  const history = useQuery({
    queryKey: queryKeys.focus.sessions({ from: weekStart, to: today }),
    queryFn: () =>
      unwrap(
        api.GET('/focus/sessions', {
          params: { query: { from: weekStart, to: today, limit: 100 } },
        }),
      ),
    select: (page) => page.results.filter((s) => !s.is_deleted),
    enabled: connected,
  });
  const [habitId, setHabitId] = useState<string>(params.get('habit') ?? '');
  const currentBlock = useQuery({
    queryKey: [...queryKeys.focus.currentBlock(), habitId],
    queryFn: () =>
      unwrap(api.GET('/focus/current-block', { params: { query: { habit: habitId } } })),
    enabled: connected && online && habitId !== '',
  });
  const [linkBlock, setLinkBlock] = useState(true);
  const [presetId, setPresetId] = useState<string>('');
  const [openedAt] = useState(() => Date.now());
  const [custom, setCustom] = useState<TimerConfig>({
    work_minutes: 25,
    break_minutes: 5,
    long_break_minutes: null,
    cycles: 4,
  });
  const manualOpen = location.pathname === '/sessions/manual';

  const presetList = presets.data ?? [];
  const selectedPreset =
    presetId === 'custom'
      ? null
      : (presetList.find((p) => p.id === presetId) ?? presetList[0] ?? null);
  const config: TimerConfig = presetId === 'custom' || !selectedPreset ? custom : selectedPreset;
  const selectedHabit = (habits.data ?? []).find((h) => h.id === habitId);
  const block = currentBlock.data?.instance ?? null;
  const endsAt = useMemo(
    () =>
      formatInstant(
        new Date(
          plannedEnd({ startedAt: openedAt, config, pauses: [], skips: [] }, openedAt),
        ).toISOString(),
        timezone,
        locale,
        { hour: 'numeric', minute: '2-digit' },
      ),
    [config, timezone, locale, openedAt],
  );

  if (integration.isPending) return <PageSkeleton />;

  if (!connected) {
    return (
      <Page title={t('title')} description={t('subtitle')}>
        <EmptyState
          illustration={<SessionsLockedCalendarIllustration />}
          title={t('locked.title')}
          body={t('locked.body')}
          action={
            <Button
              size={48}
              disabled={!online}
              loading={connect.isPending}
              onClick={() => connect.mutate()}
            >
              {t('locked.cta')}
            </Button>
          }
        />
        <Note variant="centered">{t('locked.note')}</Note>
      </Page>
    );
  }

  async function onStart() {
    if (!selectedHabit) return;
    await start({
      habitId: selectedHabit.id,
      habitTitle: selectedHabit.title,
      config,
      presetId: selectedPreset && presetId !== 'custom' ? selectedPreset.id : null,
      eventInstance: linkBlock ? (block?.id ?? null) : null,
    });
    await navigate('/sessions/active');
  }

  const todaySessions = (history.data ?? []).filter(
    (s) =>
      formatInstant(s.started_at, timezone, 'en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }) === today,
  );
  const weekMinutes = Math.round(
    (history.data ?? []).reduce((total, s) => total + s.focused_seconds, 0) / 60,
  );
  const habitTitle = (id: string) => (habits.data ?? []).find((h) => h.id === id)?.title ?? '';

  return (
    <Page title={t('title')} description={t('subtitle')}>
      <SupportingText size="xs">{t('iosNote')}</SupportingText>
      <SplitLayout variant="session">
        <Stack minWidth gap="5">
          {active ? (
            <Banner
              variant="info"
              action={{
                label: t('today:card.viewSession'),
                onClick: () => void navigate('/sessions/active'),
              }}
            >
              {t('reasons.running')}
            </Banner>
          ) : null}
          {block ? (
            <SessionCalendarBlock
              timeLabel={t('start.liveBlock', {
                start: formatInstant(block.start_at, timezone, locale, {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
                end: formatInstant(block.end_at, timezone, locale, {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
              })}
              title={block.title}
              linkLabel={t('start.linkToBlock')}
              linked={linkBlock}
              onLinkedChange={setLinkBlock}
            />
          ) : null}
          <FieldGroup
            legend={
              <>
                {t('start.habit')} <RequiredNote>· {t('start.required')}</RequiredNote>
              </>
            }
          >
            <SupportingText size="xs">{t('start.onlyCalendar')}</SupportingText>
            {(habits.data ?? []).length === 0 ? (
              <SupportingText size="sm">{t('noHabits')}</SupportingText>
            ) : null}
            {(habits.data ?? []).map((habit) => {
              const reason = unavailableReason(habit);
              return (
                <RadioCard
                  key={habit.id}
                  name="session-habit"
                  value={habit.id}
                  checked={habitId === habit.id}
                  disabled={reason !== null}
                  onChange={setHabitId}
                  title={habit.title}
                  description={
                    reason
                      ? t(`reasons.${reason}`)
                      : (habit.calendar_series_detail?.title ?? undefined)
                  }
                />
              );
            })}
          </FieldGroup>
          <FieldGroup variant="title-spacious" legend={t('start.config')}>
            <Inline variant="wrap">
              {presetList.map((preset) => (
                <Chip
                  key={preset.id}
                  size={44}
                  selected={(selectedPreset?.id ?? '') === preset.id && presetId !== 'custom'}
                  onClick={() => setPresetId(preset.id)}
                >
                  {preset.name}
                </Chip>
              ))}
              <Chip
                size={44}
                selected={presetId === 'custom'}
                onClick={() => setPresetId('custom')}
              >
                {t('start.custom')}
              </Chip>
            </Inline>
            {presetId === 'custom' ? (
              <Card compact stacked>
                {(['work_minutes', 'break_minutes', 'cycles'] as const).map((field) => (
                  <Inline key={field} variant="between">
                    <FieldLabel>
                      {t(
                        `custom.${field === 'work_minutes' ? 'work' : field === 'break_minutes' ? 'break' : 'cycles'}`,
                      )}
                    </FieldLabel>
                    <Stepper
                      size={44}
                      value={custom[field]}
                      step={field === 'cycles' ? 1 : 5}
                      min={field === 'break_minutes' ? 0 : 1}
                      max={field === 'cycles' ? 12 : 180}
                      decreaseLabel={`${field} −`}
                      increaseLabel={`${field} +`}
                      onChange={(value) => setCustom((c) => ({ ...c, [field]: value }))}
                    />
                  </Inline>
                ))}
              </Card>
            ) : null}
            <SupportingText size="sm">
              {t('start.configDetail', {
                focus: config.work_minutes,
                break: config.break_minutes,
                cycles: config.cycles,
              })}{' '}
              {t('start.endsAt', { time: endsAt })}
            </SupportingText>
          </FieldGroup>
          <Button
            size={52}
            icon={<Play size={20} strokeWidth={1.75} aria-hidden="true" />}
            disabled={!selectedHabit || Boolean(active)}
            onClick={() => void onStart()}
          >
            {t('start.submit')}
          </Button>
          <Button
            variant="ghost"
            icon={<Clock size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => void navigate('/sessions/manual')}
          >
            {t('start.manual')}
          </Button>
        </Stack>
        <SideColumn>
          <ListSection title={t('history.today')}>
            {todaySessions.length === 0 ? (
              <EmptyState
                headingLevel={3}
                illustration={<EmptySessionsIllustration />}
                title={t('history.empty.title')}
                body={t('history.empty.body')}
                compact
              />
            ) : (
              todaySessions.map((session) => (
                <ListRow
                  key={session.id}
                  icon={<Timer size={18} strokeWidth={1.75} aria-hidden="true" />}
                  title={habitTitle(session.habit)}
                  subtitle={`${formatInstant(session.started_at, timezone, locale, { hour: 'numeric', minute: '2-digit' })} · ${session.source === 'manual' ? t('history.manual') : t('history.session')}`}
                  value={duration(Math.round(session.focused_seconds / 60))}
                />
              ))
            )}
          </ListSection>
          <ListSection title={t('history.week')}>
            <ListRow
              title={t('history.weekSummary', {
                time: duration(weekMinutes),
                count: history.data?.length ?? 0,
              })}
            />
          </ListSection>
        </SideColumn>
      </SplitLayout>
      <ManualLogDialog
        open={manualOpen}
        habits={habits.data ?? []}
        today={today}
        timezone={timezone}
        onClose={() => void navigate('/sessions')}
      />
    </Page>
  );
}

/** Manual time log (BottomSheet): marked `manual` in the history and the dashboard (R16). */
function ManualLogDialog({
  open,
  habits,
  today,
  timezone,
  onClose,
}: {
  open: boolean;
  habits: Habit[];
  today: string;
  timezone: string;
  onClose: () => void;
}) {
  const { t } = useTranslation('sessions');
  const [habit, setHabit] = useState('');
  const [date, setDate] = useState(today);
  const [minutes, setMinutes] = useState(30);
  const [note, setNote] = useState('');
  const usable = habits.filter((h) => unavailableReason(h) === null);

  async function save() {
    const chosen = habit || usable[0]?.id;
    if (!chosen) return;
    const end = fromZonedTime(`${date}T12:00:00`, timezone).getTime();
    const now = new Date().toISOString();
    await writeLocal('focus_session', 'upsert', {
      id: crypto.randomUUID(),
      habit: chosen,
      event_instance: null,
      preset: null,
      config: { work_minutes: minutes, break_minutes: 0, long_break_minutes: null, cycles: 1 },
      started_at: new Date(end - minutes * 60_000).toISOString(),
      ended_at: new Date(end).toISOString(),
      focused_seconds: minutes * 60,
      cycles_completed: 1,
      status: 'completed',
      source: 'manual',
      note: note.trim() || null,
      is_deleted: false,
      created_at: now,
      updated_at: now,
    });
    toast.success(t('manualSaved'));
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title={t('manual.title')}>
      <StackedForm
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <SelectField
          label={t('manual.habit')}
          value={habit || usable[0]?.id || ''}
          options={usable.map((h) => ({ value: h.id, label: h.title }))}
          onChange={(event) => setHabit(event.target.value)}
        />
        <TextField
          label={t('manual.date')}
          type="date"
          max={today}
          min={addDaysLocal(today, -30)}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
        <Inline variant="between">
          <FieldLabel>{t('durationMinutes')}</FieldLabel>
          <Stepper
            value={minutes}
            step={5}
            min={5}
            max={600}
            unitLabel="min"
            decreaseLabel="−5 min"
            increaseLabel="+5 min"
            onChange={setMinutes}
          />
        </Inline>
        <TextAreaField
          label={`${t('manual.note')} ${t('common:actions.optional')}`}
          maxLength={280}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <SupportingText size="xs">{t('manual.notice')}</SupportingText>
        <Button type="submit" disabled={usable.length === 0}>
          {t('manual.save')}
        </Button>
      </StackedForm>
    </Dialog>
  );
}
