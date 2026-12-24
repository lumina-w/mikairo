import { ConfirmDialog, toast } from '@mikairo/ui';
import { Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApplyFreeze } from '@/features/gamification/use-gamification';
import { formatLocalDate } from '@/shared/lib/dates';

/** A failed day a freeze can still protect, as the Shop and the habit detail offer it. */
export interface ProtectableDay {
  habitId: string;
  habitTitle: string;
  /** The day, `period_start` of its period result. */
  periodStart: string;
}

/**
 * Confirms protecting a failed day with a freeze (R19, flow 19 decision 4) and applies it. A
 * freeze is spent for good, so the person confirms first; the refusal goes back to the screen.
 */
export function ProtectDayDialog({
  day,
  onClose,
  onError,
}: {
  day: ProtectableDay | null;
  onClose: () => void;
  onError: (error: unknown, day: ProtectableDay) => void;
}) {
  const { t, i18n } = useTranslation('shop');
  const apply = useApplyFreeze();
  const date = day
    ? formatLocalDate(day.periodStart, i18n.language, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : '';

  const confirm = () => {
    if (!day) return;
    apply.mutate(
      { habitId: day.habitId, periodStart: day.periodStart },
      {
        onSuccess: (result) => {
          toast(t('protect.done', { habit: day.habitTitle, count: result.current_streak }), {
            tone: 'success',
          });
          onClose();
        },
        onError: (error) => {
          onClose();
          onError(error, day);
        },
      },
    );
  };

  return (
    <ConfirmDialog
      open={day !== null}
      icon={Shield}
      title={t('protect.title', { habit: day?.habitTitle ?? '' })}
      confirmIcon={Shield}
      confirmLabel={t('protect.confirm')}
      cancelLabel={t('protect.cancel')}
      closeLabel={t('protect.close')}
      {...(apply.isPending ? { loading: true, loadingReason: t('protect.running') } : {})}
      onCancel={onClose}
      onConfirm={confirm}
    >
      {t('protect.body', { date })}
    </ConfirmDialog>
  );
}
