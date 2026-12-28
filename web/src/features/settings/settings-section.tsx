import { Banner, Button, ConfirmDialog, SectionDialog, type SectionDialogProps } from '@mikairo/ui';
import { RefreshCw, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useOnline } from '@/shared/hooks/use-online';

export interface SectionForm {
  children: ReactNode;
  /** The save hit a change made on another device. */
  conflict?: boolean;
  /** Whether the form differs from what is saved: leaving asks first, saving sends it. */
  dirty: boolean;
  onReload?: () => void;
  /** Puts every field back to what is saved. */
  onReset: () => void;
  /** Saves every changed field and calls `done` once all of them are saved. */
  onSave: (done: () => void) => void;
  saving: boolean;
  title: string;
}

export interface SettingsSectionProps extends Pick<
  SectionDialogProps,
  'banner' | 'description' | 'details' | 'media' | 'size' | 'title'
> {
  facts?: SectionDialogProps['facts'];
  form: SectionForm;
  /** A form with nothing to read first, such as the password: leaving it or saving closes it. */
  formOnly?: boolean;
  onClose: () => void;
  /** Opens on the form, such as on the way back from Google. */
  startEditing?: boolean;
  /** Shown only while reading, under `banner`. */
  viewBanner?: ReactNode;
}

/**
 * One section of Settings (flow 04) in one modal: read only first, then the same modal as a form
 * with every field, saved together. It adds what every section shares to the SectionDialog: the
 * copy, Save blocked offline, the question over unsaved changes and the change made on another
 * device. It renders on the body, so no container of the page can clip it.
 */
export function SettingsSection({
  banner,
  facts = [],
  form,
  formOnly = false,
  onClose,
  startEditing = false,
  title,
  viewBanner,
  ...props
}: SettingsSectionProps) {
  const { t } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const [mode, setMode] = useState<'view' | 'edit'>(formOnly || startEditing ? 'edit' : 'view');
  const [asking, setAsking] = useState<'view' | 'close' | null>(null);

  const leave = (to: 'view' | 'close') => {
    setAsking(null);
    form.onReset();
    if (to === 'close' || formOnly) onClose();
    else setMode('view');
  };
  const tryToLeave = (to: 'view' | 'close') => {
    if (mode === 'edit' && form.dirty) setAsking(to);
    else leave(to);
  };
  const save = () => {
    if (form.dirty || formOnly) form.onSave(() => leave('view'));
    else leave('view');
  };

  return createPortal(
    <>
      <SectionDialog
        {...props}
        open
        title={title}
        facts={facts}
        mode={mode}
        closeLabel={t('edit.close')}
        onClose={() => tryToLeave('close')}
        banner={
          form.conflict ? (
            <Banner
              tone="warning"
              title={t('edit.conflictTitle')}
              dismissLabel={t('edit.dismiss')}
              action={
                <Button variant="secondary" size="sm" icon={RefreshCw} onClick={form.onReload}>
                  {t('edit.reload')}
                </Button>
              }
            >
              {t('edit.conflictBody')}
            </Banner>
          ) : (
            <>
              {banner}
              {mode === 'view' ? viewBanner : null}
            </>
          )
        }
        edit={{
          title: form.title,
          editLabel: t('edit.edit'),
          saveLabel: t('edit.save'),
          cancelLabel: t('edit.cancel'),
          onEdit: () => {
            form.onReset();
            setMode('edit');
          },
          onCancel: () => tryToLeave('view'),
          onSave: save,
          ...(form.saving ? { savingReason: t('edit.saving') } : {}),
          ...(online ? {} : { saveDisabledReason: t('common:onlineOnly') }),
          children: form.children,
        }}
      />
      <ConfirmDialog
        open={asking !== null}
        tone="destructive"
        icon={Trash2}
        title={t('edit.discardTitle')}
        confirmIcon={Trash2}
        confirmLabel={t('edit.discard')}
        cancelLabel={t('edit.keepEditing')}
        closeLabel={t('edit.close')}
        onCancel={() => setAsking(null)}
        onConfirm={() => leave(asking ?? 'view')}
      >
        {t('edit.discardBody')}
      </ConfirmDialog>
    </>,
    document.body,
  );
}
