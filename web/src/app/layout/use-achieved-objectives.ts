import { toast } from '@mikairo/ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { whenUnlocked } from '@/app/layout/timer-lock-store';
import { type AchievedObjective, OBJECTIVE_ACHIEVED } from '@/shared/offline/sync-engine';

/** Says that what the person recorded reached an objective, which moved to Achieved by itself. */
export function useAchievedObjectives(): void {
  const { t } = useTranslation('vision');
  useEffect(() => {
    const onAchieved = (event: Event) =>
      whenUnlocked(() =>
        toast(
          t('closing.byItself', { title: (event as CustomEvent<AchievedObjective>).detail.title }),
          {
            tone: 'success',
          },
        ),
      );
    window.addEventListener(OBJECTIVE_ACHIEVED, onAchieved);
    return () => window.removeEventListener(OBJECTIVE_ACHIEVED, onAchieved);
  }, [t]);
}
