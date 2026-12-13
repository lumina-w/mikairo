import { useTranslation } from 'react-i18next';
import { deviceTimeZone, formatInstant } from '@/shared/lib/dates';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { toast } from '@/shared/ui/organisms/toast-store';
import {
  isRestoreUnavailable,
  useDiscardRestore,
  useRestoreAccount,
} from '@/features/auth/use-restore';

/**
 * A sign-in on an account pending deletion (owner decision, 10-11-2026),
 * composed from ConfirmDialog: cancel the deletion (the account comes back as
 * it was, except Google Calendar) or exit (the deletion stays scheduled).
 * Closing the dialog counts as exit. Needs the network, like every sign-in.
 * The auth screens have no toast region, so the parent says the outcome.
 */
export function PendingDeletionDialog({
  purgeAfter,
  onRestored,
  onExpired,
  onExit,
}: {
  purgeAfter: string | null;
  onRestored: () => void;
  onExpired: () => void;
  onExit: () => void;
}) {
  const { t, i18n } = useTranslation('auth');
  const restore = useRestoreAccount();
  const discard = useDiscardRestore();
  const date = purgeAfter
    ? formatInstant(purgeAfter, deviceTimeZone(), i18n.language, { dateStyle: 'long' })
    : '';

  const confirm = () => {
    restore.mutate(undefined, {
      onSuccess: () => {
        toast.success(t('restore.done'));
        onRestored();
      },
      onError: (error) => {
        if (isRestoreUnavailable(error)) onExpired();
        else toast.error(t('errors.generic'));
      },
    });
  };

  const exit = () => {
    if (restore.isPending) return;
    discard.mutate();
    onExit();
  };

  return (
    <ConfirmDialog
      open={purgeAfter !== null}
      title={t('restore.title', { date })}
      body={t('restore.body')}
      confirmLabel={t('restore.confirm')}
      cancelLabel={t('restore.exit')}
      loading={restore.isPending}
      onConfirm={confirm}
      onCancel={exit}
    />
  );
}
