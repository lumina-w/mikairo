import { Dialog, Skeleton, SkeletonRegion, Stack, Text } from '@mikairo/ui';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useTimedHabits } from '@/features/stopwatch/use-stopwatch';
import { useStopwatchRun } from '@/features/stopwatch/use-stopwatch-run';

/**
 * The stopwatch of a habit over the current screen (flow 09): start, pause, resume, and log or
 * discard. Closing it leaves the run going. A run of another habit shows first, since only one is
 * open at a time.
 */
export function StopwatchDialog({
  habit,
  onClose,
}: {
  habit: { id: string; title: string };
  onClose: () => void;
}) {
  const { t } = useTranslation('stopwatch');
  const habits = useTimedHabits();
  const stopwatch = useStopwatchRun({
    picked: habits?.find((item) => item.id === habit.id),
    onSaved: (saved) => {
      if (saved === habit.id) onClose();
    },
  });
  const { run } = stopwatch;
  return createPortal(
    <>
      <Dialog
        open={!stopwatch.covered}
        title={t('page.title')}
        closeLabel={t('dialog.close')}
        {...(run ? { description: t('dialog.keepsRunning') } : {})}
        onClose={onClose}
      >
        {run === undefined || !habits ? (
          <SkeletonRegion label={t('page.loading')}>
            <Skeleton />
            <Skeleton />
          </SkeletonRegion>
        ) : (
          <Stack gap={4}>
            {run && run.habit !== habit.id ? (
              <Text as="p" variant="bodySm">
                {t('dialog.other', { running: stopwatch.habit?.title ?? '', habit: habit.title })}
              </Text>
            ) : null}
            {stopwatch.panel}
          </Stack>
        )}
      </Dialog>
      {stopwatch.overlays}
    </>,
    document.body,
  );
}
