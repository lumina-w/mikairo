import { ConfirmDialog, toast } from '@mikairo/ui';
import { ArchiveRestore } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { type Habit, useArchiveHabit } from '@/features/habits/use-habits';
import { describeError } from '@/shared/api/describe-error';

/**
 * Confirms that an archived habit goes back to Today (flow 07, step 5), as its page does. The page
 * that opens its summary renders it, once the summary is closed.
 */
export function ReactivateHabitDialog({
  habit,
  onError,
  onClose,
}: {
  habit: Pick<Habit, 'id' | 'title'>;
  /** Shows a failure on the page: a toast has no error tone. */
  onError: (message: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation('habitDetail');
  const archive = useArchiveHabit();
  return (
    <ConfirmDialog
      open
      icon={ArchiveRestore}
      title={t('page.unarchiveDialog.title', { habit: habit.title })}
      cancelLabel={t('page.cancel')}
      closeLabel={t('page.closeDialog')}
      confirmIcon={ArchiveRestore}
      confirmLabel={t('page.unarchiveDialog.confirm')}
      {...busy(archive.isPending, t('page.archiveDialog.saving'))}
      onCancel={onClose}
      onConfirm={() =>
        archive.mutate(
          { id: habit.id, archive: false },
          {
            onSuccess: () => {
              onClose();
              toast(t('page.unarchived'), { tone: 'success' });
            },
            onError: (error) => {
              onClose();
              onError(describeError(error));
            },
          },
        )
      }
    >
      {t('page.unarchiveDialog.body')}
    </ConfirmDialog>
  );
}
