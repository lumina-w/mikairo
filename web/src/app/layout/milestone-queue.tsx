import { MilestoneDialog } from '@mikairo/ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { useNoticesHeld } from '@/app/layout/timer-lock-store';
import { useMilestoneQueue } from '@/features/gamification/use-milestones';
import { flushMarks, mark } from '@/features/notifications/notice-marks';
import { useOnline } from '@/shared/hooks/use-online';

/**
 * Global milestone celebration (flow 18): one unseen milestone at a time, oldest first, by its
 * unit (days, weeks or months) with the server's message; closing it marks it seen, offline too,
 * and the marks made offline go out on reconnect (flow 20, decision 5). Held back while a focus
 * session runs full screen or a timer locks the app. A milestone pays no coins and archives nothing (R8, R18).
 */
export function MilestoneQueue() {
  const { t, i18n } = useTranslation('milestones');
  const online = useOnline();
  const { pathname } = useLocation();
  const held = useNoticesHeld();
  const { queue } = useMilestoneQueue(online);

  useEffect(() => {
    if (online) void flushMarks();
  }, [online]);

  const current = queue[0];
  if (!current || held || pathname === '/sessions/active') return null;
  const { milestone, variant, nextDays } = current;
  const unit = milestone.threshold_unit;
  const count = milestone.threshold;
  const habit = milestone.habit_title;
  const quit = variant === 'quit';
  const title =
    unit === 'days'
      ? quit
        ? t('quit.title', { days: count, what: habit })
        : t('build.title', { days: count, habit })
      : t(`byUnit.${unit}.${quit ? 'quitTitle' : 'buildTitle'}`, { count, habit, what: habit });
  const next =
    nextDays === null
      ? undefined
      : unit === 'days'
        ? t('next', { days: nextDays })
        : t(`byUnit.${unit}.next`, { count: nextDays });
  const seen = () => void mark('milestone', milestone.id, online);

  return (
    <MilestoneDialog
      key={milestone.id}
      open
      headingLevel="h2"
      locale={i18n.language}
      variant={quit ? 'quit' : 'build'}
      kicker={
        unit === 'days' ? t('kicker', { days: count }) : t(`byUnit.${unit}.kicker`, { count })
      }
      title={title}
      message={milestone.message}
      {...(next ? { next } : {})}
      {...(queue.length > 1
        ? {
            queue: {
              position: 1,
              total: queue.length,
              label: (position: string, total: string) => t('queue', { position, total }),
            },
          }
        : {})}
      continueLabel={t('continue')}
      closeLabel={t('close')}
      onContinue={seen}
      onClose={seen}
    />
  );
}
