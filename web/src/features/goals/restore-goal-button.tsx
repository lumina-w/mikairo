import { Button, toast } from '@mikairo/ui';
import { ArchiveRestore } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { type Goal, useUnarchiveGoal } from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { describeError } from '@/shared/api/describe-error';

/** Restores an archived goal from the archived list or from its Closing tab. */
export function RestoreGoalButton({
  goal,
  online,
  fullWidth = false,
  onError,
}: {
  goal: Goal;
  online: boolean;
  /** Fills its column in the list of goals. */
  fullWidth?: boolean;
  /** Shows a failed restore on the page: a toast has no error tone. */
  onError: (message: string) => void;
}) {
  const { t } = useTranslation('goals');
  const restore = useUnarchiveGoal();
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      fullWidth={fullWidth}
      icon={ArchiveRestore}
      aria-label={t('archived.restoreNamed', { goal: goal.title })}
      {...(online
        ? busy(restore.isPending, t('archived.restoring'))
        : blockedBy(t('detail.offlineReason')))}
      onClick={() =>
        void restore.mutateAsync(goal.id).then(
          () => toast(t('archived.restored'), { tone: 'success' }),
          (reason: unknown) => onError(describeError(reason)),
        )
      }
    >
      {t('archived.restore')}
    </Button>
  );
}
