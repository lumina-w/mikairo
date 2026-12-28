import { ConfirmDialog, Text } from '@mikairo/ui';
import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useLogout } from '@/features/auth/use-auth';
import { useSyncStore } from '@/shared/offline/sync-store';

/** Asks before signing out, and says how many changes would be lost with it. */
export function LogoutDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(['auth', 'settings', 'common']);
  const navigate = useNavigate();
  const logout = useLogout();
  const pending = useSyncStore((state) => state.pendingCount);
  return (
    <ConfirmDialog
      open
      tone={pending > 0 ? 'destructive' : 'default'}
      icon={LogOut}
      confirmIcon={LogOut}
      title={t('logout.title')}
      confirmLabel={t('logout.confirm')}
      cancelLabel={t('common:actions.cancel')}
      closeLabel={t('common:actions.close')}
      loading={logout.isPending}
      loadingReason={t('settings:edit.signingOut')}
      onCancel={onClose}
      onConfirm={() =>
        void logout.mutateAsync().finally(() => void navigate('/login', { replace: true }))
      }
    >
      <Text as="p" variant="body">
        {pending > 0 ? t('logout.bodyPending', { count: pending }) : t('logout.body')}
      </Text>
    </ConfirmDialog>
  );
}
