import { ConfirmDialog, IconButton, Menu, type MenuItem, toast } from '@mikairo/ui';
import { Archive, ArchiveRestore, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { busy } from '@/features/auth/field-copy';
import { type Habit, useArchiveHabit, useDeleteHabit } from '@/features/habits/use-habits';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';

type Dialog = 'archive' | 'unarchive' | 'delete' | null;

/** The habit's menu (flow 07, steps 2, 4 to 6): edit, archive or unarchive, delete, each confirmed. */
export function HabitActions({
  habit,
  onError,
}: {
  habit: Habit;
  /** Shows a failed action on the page: a toast has no error tone. */
  onError: (message: string) => void;
}) {
  const { t } = useTranslation('habitDetail');
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const online = useOnline();
  const archive = useArchiveHabit();
  const remove = useDeleteHabit();
  const [dialog, setDialog] = useState<Dialog>(null);
  const archived = habit.status === 'archived';
  const offline = online
    ? {}
    : { disabled: true as const, disabledReason: t('page.offlineReason') };

  const toggleArchive = (value: boolean) =>
    archive.mutate(
      { id: habit.id, archive: value },
      {
        onSuccess: () => {
          setDialog(null);
          toast(value ? t('archived') : t('page.unarchived'), { tone: 'success' });
        },
        onError: (error) => {
          setDialog(null);
          onError(describeError(error));
        },
      },
    );

  const items: MenuItem[] = [
    {
      value: 'edit',
      label: t('edit'),
      icon: Pencil,
      onSelect: () => openForm(`/habits/${habit.id}/edit`),
      ...offline,
    },
    archived
      ? {
          value: 'unarchive',
          label: t('unarchive'),
          icon: ArchiveRestore,
          onSelect: () => setDialog('unarchive'),
          ...offline,
        }
      : {
          value: 'archive',
          label: t('actions.archive'),
          icon: Archive,
          onSelect: () => setDialog('archive'),
          ...offline,
        },
    {
      value: 'delete',
      label: t('actions.delete'),
      icon: Trash2,
      tone: 'danger',
      onSelect: () => setDialog('delete'),
      ...offline,
    },
  ];

  const common = {
    cancelLabel: t('page.cancel'),
    closeLabel: t('page.closeDialog'),
    onCancel: () => setDialog(null),
  };

  return (
    <>
      <Menu
        label={t('page.menu')}
        items={items}
        trigger={<IconButton icon={Ellipsis} aria-label={t('page.menu')} variant="secondary" />}
      />
      <ConfirmDialog
        {...common}
        open={dialog === 'archive'}
        icon={Archive}
        title={t('page.archiveDialog.title', { habit: habit.title })}
        confirmIcon={Archive}
        confirmLabel={t('page.archiveDialog.confirm')}
        {...busy(archive.isPending, t('page.archiveDialog.saving'))}
        onConfirm={() => toggleArchive(true)}
      >
        {t('page.archiveDialog.body')}
      </ConfirmDialog>
      <ConfirmDialog
        {...common}
        open={dialog === 'unarchive'}
        icon={ArchiveRestore}
        title={t('page.unarchiveDialog.title', { habit: habit.title })}
        confirmIcon={ArchiveRestore}
        confirmLabel={t('page.unarchiveDialog.confirm')}
        {...busy(archive.isPending, t('page.archiveDialog.saving'))}
        onConfirm={() => toggleArchive(false)}
      >
        {t('page.unarchiveDialog.body')}
      </ConfirmDialog>
      <ConfirmDialog
        {...common}
        open={dialog === 'delete'}
        tone="destructive"
        icon={Trash2}
        title={t('deleteDialog.title', { habit: habit.title })}
        confirmIcon={Trash2}
        confirmLabel={t('deleteDialog.confirm')}
        {...(remove.isPending ? { loading: true, loadingReason: t('page.deleting') } : {})}
        {...(archived
          ? {}
          : {
              alternative: {
                icon: Archive,
                label: t('deleteDialog.archiveInstead'),
                onSelect: () => toggleArchive(true),
              },
            })}
        onConfirm={() =>
          remove.mutate(habit.id, {
            onSuccess: () => {
              setDialog(null);
              toast(t('deleted'), { tone: 'success' });
              void navigate('/habits', { replace: true });
            },
            onError: (error) => {
              setDialog(null);
              onError(describeError(error));
            },
          })
        }
      >
        {t('deleteDialog.bodyNoCount')}
      </ConfirmDialog>
    </>
  );
}
