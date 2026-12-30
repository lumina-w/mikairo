import {
  Banner,
  ConfirmDialog,
  EditFieldSheet,
  FormField,
  IconButton,
  Menu,
  toast,
} from '@mikairo/ui';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';

/** Rename and Delete of a label (R23) or an "Otro" subcategory (R22): a menu, a sheet, a dialog. */
export function NameActions({
  name,
  maxLength,
  copy,
  onRename,
  onDelete,
}: {
  name: string;
  maxLength: number;
  /** The strings of the thing that is named. */
  copy: 'own' | 'labels';
  onRename: (name: string) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}) {
  const { t } = useTranslation('categories');
  const online = useOnline();
  const [open, setOpen] = useState<'rename' | 'delete' | null>(null);
  const [value, setValue] = useState(name);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offline = online ? {} : { disabled: true as const, disabledReason: t('names.offline') };

  const show = (dialog: 'rename' | 'delete') => {
    setValue(name);
    setError(null);
    setOpen(dialog);
  };
  const run = async (action: () => Promise<unknown>, done: string) => {
    setPending(true);
    setError(null);
    try {
      await action();
      setOpen(null);
      toast(done, { tone: 'success' });
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setPending(false);
    }
  };
  const save = () => {
    const next = value.trim();
    if (next === name) setOpen(null);
    else if (next === '') setError(t('names.required'));
    else void run(() => onRename(next), t(`${copy}.renamed`));
  };

  return (
    <>
      <Menu
        label={t('names.menu', { name })}
        trigger={
          <IconButton icon={Ellipsis} variant="secondary" aria-label={t('names.menu', { name })} />
        }
        items={[
          {
            value: 'rename',
            label: t('names.rename'),
            icon: Pencil,
            onSelect: () => show('rename'),
            ...offline,
          },
          {
            value: 'delete',
            label: t('names.delete'),
            icon: Trash2,
            tone: 'danger',
            onSelect: () => show('delete'),
            ...offline,
          },
        ]}
      />
      <EditFieldSheet
        open={open === 'rename'}
        title={t(`${copy}.renameTitle`)}
        saveLabel={t('names.save')}
        cancelLabel={t('names.cancel')}
        closeLabel={t('names.close')}
        onClose={() => setOpen(null)}
        onSave={save}
        {...(pending
          ? { saving: true as const, savingReason: t('names.saving') }
          : { saving: false as const })}
      >
        <FormField
          label={t('names.name')}
          helper={t(`${copy}.nameHelper`)}
          maxLength={maxLength}
          counterLabel={(count, max) => t('names.counter', { count, max })}
          placeholder={t(`${copy}.placeholder`)}
          errorMessages={{ valueMissing: t('names.required') }}
          required
          value={value}
          onChange={(event) => setValue(event.target.value)}
          {...(error ? { error } : {})}
        />
      </EditFieldSheet>
      <ConfirmDialog
        open={open === 'delete'}
        tone="destructive"
        icon={Trash2}
        title={t('names.deleteTitle', { name })}
        confirmIcon={Trash2}
        confirmLabel={t('names.delete')}
        cancelLabel={t('names.cancel')}
        closeLabel={t('names.close')}
        {...busy(pending, t('names.deleting'))}
        onCancel={() => setOpen(null)}
        onConfirm={() => void run(onDelete, t(`${copy}.deleted`))}
      >
        {error ? (
          <Banner
            tone="error"
            title={t('names.deleteFailed')}
            dismissLabel={t('habits.dismiss')}
            action={null}
          >
            {error}
          </Banner>
        ) : (
          t(`${copy}.deleteBody`)
        )}
      </ConfirmDialog>
    </>
  );
}
