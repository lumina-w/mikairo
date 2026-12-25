import { Banner, Button, EditFieldSheet } from '@mikairo/ui';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useOnline } from '@/shared/hooks/use-online';

export interface SettingSheetProps {
  children: ReactNode;
  description?: string;
  /** A Banner of the field itself; the conflict banner of the sheet takes its place. */
  banner?: ReactNode;
  /** Blocks Save while the value is invalid or unchanged; the reason is shown in a tooltip. */
  invalidReason?: string;
  onClose: () => void;
  onSave: () => void;
  open: boolean;
  /** Set by the sheet's owner when the save hit a change made on another device. */
  conflict?: boolean;
  onReload?: () => void;
  saving: boolean;
  title: string;
}

/**
 * One editable setting (flow 04): the library EditFieldSheet with the shared copy, Save blocked
 * offline (every setting is edited online only) and the banner of a change made on another device.
 */
export function SettingSheet({
  banner,
  children,
  conflict = false,
  description,
  invalidReason,
  onClose,
  onReload,
  onSave,
  open,
  saving,
  title,
}: SettingSheetProps) {
  const { t } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const blocked = !online ? t('common:onlineOnly') : invalidReason;
  const save = saving
    ? ({ saving: true, savingReason: t('edit.saving') } as const)
    : blocked
      ? ({ saveDisabled: true, saveDisabledReason: blocked } as const)
      : {};
  return (
    <EditFieldSheet
      {...save}
      open={open}
      title={title}
      description={description}
      saveLabel={t('edit.save')}
      cancelLabel={t('edit.cancel')}
      closeLabel={t('edit.close')}
      onClose={onClose}
      onSave={onSave}
      banner={
        conflict ? (
          <Banner
            tone="warning"
            title={t('edit.conflictTitle')}
            dismissLabel={t('edit.dismiss')}
            action={
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onReload}>
                {t('edit.reload')}
              </Button>
            }
          >
            {t('edit.conflictBody')}
          </Banner>
        ) : (
          banner
        )
      }
    >
      {children}
    </EditFieldSheet>
  );
}
