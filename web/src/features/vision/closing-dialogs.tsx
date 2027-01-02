import { ConfirmDialog, Dialog, FormField, Stack, Text, toast } from '@mikairo/ui';
import { CircleCheck, CircleSlash, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Objective, useMoveObjective } from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';

/**
 * Asks before an objective is achieved, from its page and from the board, with how the person said
 * they would know.
 */
export function AchieveDialog({
  open,
  verification,
  loading,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  /** "How you check it" of the objective, when it has one. */
  verification?: string | null | undefined;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation('vision');
  return (
    <ConfirmDialog
      open={open}
      icon={Trophy}
      title={t('closing.achieveTitle')}
      closeLabel={t('dismiss')}
      cancelLabel={t('cancel')}
      confirmLabel={t('closing.achieve')}
      confirmIcon={CircleCheck}
      loading={loading}
      loadingReason={t('saving')}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      {verification ? (
        <Stack gap={3}>
          <Stack gap={1}>
            <Text variant="label">{t('form.verification')}</Text>
            <Text>{verification}</Text>
          </Stack>
          <Text>{t('closing.achieveBody')}</Text>
        </Stack>
      ) : (
        t('closing.achieveBody')
      )}
    </ConfirmDialog>
  );
}

/** Drops an objective, with a note of why. */
export function DropDialog({
  objective,
  onClose,
}: {
  objective: Pick<Objective, 'id'>;
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const move = useMoveObjective();
  const [note, setNote] = useState('');
  return (
    <Dialog
      open
      title={t('closing.dropTitle')}
      description={t('closing.dropBody')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: CircleSlash,
          label: t('closing.drop'),
          ...(move.isPending ? { loadingReason: t('saving') } : {}),
          onSelect: () =>
            move.mutate(
              { id: objective.id, move: 'drop', note: note.trim() },
              {
                onSuccess: () => toast(t('closing.done.drop'), { tone: 'success' }),
                onError: (error) => toast(explain(error)),
                onSettled: onClose,
              },
            ),
        },
      ]}
    >
      <FormField
        type="multiline"
        rows={2}
        label={t('closing.note')}
        placeholder={t('closing.notePlaceholder')}
        helper={t('optional')}
        maxLength={280}
        counterLabel={(count, max) => t('counter', { count, max })}
        errorMessages={{}}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
    </Dialog>
  );
}
