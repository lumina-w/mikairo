import { MiniTimer } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useNow } from '@/features/sessions/use-now';
import { durationWords } from '@/features/stopwatch/duration-words';
import { elapsedSeconds } from '@/features/stopwatch/stopwatch-time';
import { useOpenRun, useStopwatchActions } from '@/features/stopwatch/use-stopwatch';
import { db } from '@/shared/offline/db';

/**
 * The open stopwatch run on every screen but its own (flow 09, "goes back to it"): a press opens
 * `/stopwatch`, and it pauses or resumes in place.
 */
export function StopwatchMiniTimer({ placement }: { placement: 'header' }) {
  const { t, i18n } = useTranslation('stopwatch');
  const location = useLocation();
  const run = useOpenRun();
  const actions = useStopwatchActions();
  const now = useNow(run?.status === 'running');
  const habit = useLiveQuery(
    async () => (run ? await db.habits.get(run.habit) : undefined),
    [run?.habit],
  );
  if (!run || !habit || location.pathname === '/stopwatch') return null;
  const paused = run.status === 'paused';
  const elapsed = elapsedSeconds(run, now);
  return (
    <MiniTimer
      asChild
      layout={placement}
      habit={habit.title}
      phase="focus"
      rounding="floor"
      phaseLabel={paused ? t('mini.paused') : t('mini.phase')}
      paused={paused}
      time={elapsed}
      timeLabel={t('mini.time', { elapsed: durationWords(elapsed, t) })}
      locale={i18n.language}
      pauseLabel={t('panel.pause')}
      resumeLabel={t('panel.resume')}
      onPause={() => void actions.pause(run)}
      onResume={() => void actions.resume(run)}
    >
      <Link to="/stopwatch" />
    </MiniTimer>
  );
}
