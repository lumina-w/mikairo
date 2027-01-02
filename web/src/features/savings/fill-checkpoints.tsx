import { Button, ConfirmDialog, toast } from '@mikairo/ui';
import { CircleCheck, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useSavingsText } from '@/features/savings/savings-text';
import { type SavingsPlanList, useFillCheckpoints } from '@/features/savings/use-savings';
import type { Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';

/**
 * Takes to the periods still open the amounts the savings plans leave in them (flow 24). It shows
 * only while one of them expects something else.
 */
export function FillCheckpoints({
  objective,
  list,
  online,
}: {
  objective: Objective;
  list: SavingsPlanList | undefined;
  online: boolean;
}) {
  const { t } = useTranslation('savings');
  const text = useSavingsText(objective.currency ?? 'cop');
  const { checkpointName } = useVisionText();
  const fill = useFillCheckpoints();
  const [asking, setAsking] = useState(false);
  const waiting = (list?.checkpoints ?? []).filter(
    (row) => row.expected_value !== row.proposed_value,
  );
  if (waiting.length === 0) return null;
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        icon={RefreshCw}
        {...blockedBy(online ? undefined : t('offlineReason'))}
        onClick={() => setAsking(true)}
      >
        {t('checkpoints.update')}
      </Button>
      <ConfirmDialog
        open={asking}
        icon={RefreshCw}
        title={t('checkpoints.update')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('checkpoints.confirm')}
        confirmIcon={CircleCheck}
        loading={fill.isPending}
        loadingReason={t('saving')}
        onCancel={() => setAsking(false)}
        onConfirm={() =>
          fill.mutate(objective.id, {
            onSuccess: () => toast(t('checkpoints.done'), { tone: 'success' }),
            onError: (error) => toast(text.explain(error)),
            onSettled: () => setAsking(false),
          })
        }
      >
        {t('checkpoints.about', {
          changes: waiting
            .map((row) =>
              t('checkpoints.change', {
                period: checkpointName(row),
                from: text.money(row.expected_value ?? 0),
                to: text.money(row.proposed_value),
              }),
            )
            .join('; '),
        })}
      </ConfirmDialog>
    </>
  );
}
