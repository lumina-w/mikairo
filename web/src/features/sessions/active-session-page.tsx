import { ProgressCaption } from '@/shared/ui/molecules/progress-caption';
import { Note } from '@/shared/ui/atoms/note';
import { Center } from '@/shared/ui/atoms/center';
import { CycleIndicator } from '@/shared/ui/molecules/cycle-indicator';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { SideColumn } from '@/shared/ui/templates/side-column';
import { ContentSection } from '@/shared/ui/molecules/content-section';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { useToday } from '@/features/today/use-today';
import { formatNumber, unitSymbolKey } from '@/shared/lib/format';
import { ProgressBar } from '@/shared/ui/atoms/progress-bar';
import { FocusTimer } from '@/shared/ui/organisms/focus-timer';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { useSessionStore } from '@/features/sessions/session-store';
import { useRunningSession } from '@/features/sessions/use-running-session';

function useTimerSize(): 280 | 400 {
  return useMediaQuery(DESKTOP_QUERY) ? 400 : 280;
}

/** Running session (1g, 1h, 8b): timer from timestamps, habit progress live with the running focus, cycle strip. */
export function ActiveSessionPage() {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const navigate = useNavigate();
  const restored = useSessionStore((store) => store.restored);
  const active = useSessionStore((store) => store.active);
  const { pause, resume, skipBreak, end } = useSessionStore();
  const { state } = useRunningSession();
  const today = useToday();
  const size = useTimerSize();

  if (!restored) return <PageSkeleton />;
  if (!active || !state) return <Navigate to="/sessions" replace />;
  const item = today.data?.habits.find((h) => h.habit.id === active.habitId);
  const unitKey = item ? unitSymbolKey[item.habit.unit] : null;
  const unit = unitKey ? t(`common:units.${unitKey}`) : '';
  const runningInUnit =
    item?.habit.unit === 'hours' ? state.focusedSec / 3600 : state.focusedSec / 60;
  const value = (item?.period.total_value ?? 0) + runningInUnit;

  async function onEnd() {
    const result = await end();
    if (result) await navigate(`/sessions/${result.id}/summary`, { replace: true });
  }

  return (
    <Page title={t('title')} heading={active.habitTitle} hideHeading={false}>
      <SplitLayout variant="timer">
        <Center>
          <FocusTimer
            phase={state.phase === 'done' ? 'focus' : state.phase}
            paused={state.paused}
            remainingSec={state.remainingSec}
            phaseLengthSec={state.phaseLengthSec}
            cycle={state.cycle}
            cycles={state.cycles}
            size={size}
            onPause={() => void pause()}
            onResume={() => void resume()}
            onSkipBreak={() => void skipBreak()}
            onEnd={() => void onEnd()}
          />
        </Center>
        <SideColumn>
          {state.phase === 'break' ? <Note variant="break">{t('run.breakHint')}</Note> : null}
          {item ? (
            <ContentSection
              id="today-progress"
              variant="card"
              title={t('run.todayIn', { habit: active.habitTitle })}
            >
              <ProgressBar
                value={value}
                min={item.period.minimum}
                goal={item.period.target ?? item.period.minimum ?? 1}
                label={active.habitTitle}
                valueText={`${formatNumber(value, i18n.language)} ${unit}`}
              />
              <ProgressCaption
                value={`${formatNumber(value, i18n.language)} ${unit}`}
                detail={t('common:target.minGoal', {
                  min: formatNumber(item.period.minimum ?? 0, i18n.language),
                  goal: formatNumber(item.period.target ?? item.period.minimum ?? 0, i18n.language),
                })}
              />
            </ContentSection>
          ) : null}
          <CycleIndicator
            label={t('run.cycle', { cycle: state.cycle, total: state.cycles })}
            cycles={state.cycles}
            completed={state.cyclesCompleted}
            current={state.cycle}
          />
        </SideColumn>
      </SplitLayout>
    </Page>
  );
}
