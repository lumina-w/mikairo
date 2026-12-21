import { ConfirmDialog } from '@mikairo/ui';
import { TriangleAlert, UserRoundCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { deviceTimeZone, formatInstant } from '@/shared/lib/dates';
// The confirmation shows in the app shell after the redirect, whose toasts still come from here.
import { toast as appToast } from '@/shared/ui/organisms/toast-store';
import {
  isRestoreUnavailable,
  useDiscardRestore,
  useRestoreAccount,
} from '@/features/auth/use-restore';

/**
 * A sign-in on an account pending deletion (flow 05, owner decision of 10-11-2026): cancel the
 * deletion (the account comes back as it was, except Google Calendar) or keep it. Closing the
 * dialog keeps it too. Needs the network, like every sign-in.
 */
export function PendingDeletionDialog({
  purgeAfter,
  onRestored,
  onExpired,
  onFailed,
  onExit,
}: {
  purgeAfter: string | null;
  onRestored: () => void;
  onExpired: () => void;
  onFailed: () => void;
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
        appToast.success(t('restore.done'));
        onRestored();
      },
      onError: (error) => (isRestoreUnavailable(error) ? onExpired() : onFailed()),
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
      icon={TriangleAlert}
      title={t('restore.title', { date })}
      confirmIcon={UserRoundCheck}
      confirmLabel={t('restore.confirm')}
      cancelLabel={t('restore.exit')}
      closeLabel={t('ui.close')}
      loading={restore.isPending}
      loadingReason={t('ui.restoring')}
      onConfirm={confirm}
      onCancel={exit}
    >
      {t('restore.body')}
    </ConfirmDialog>
  );
}
