import { Button, Stack, Text } from '@mikairo/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { PlanDialog } from '@/features/savings/plan-dialog';
import type { Objective } from '@/features/vision/use-vision';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * Offers the first savings plan of something to buy (flow 24); the others are in its menu. It stays
 * in its place once there is one, or the dialog would go before saying it was saved.
 */
export function SavingsInvitation({
  objective,
  today,
  online,
}: {
  objective: Objective;
  today: LocalDate;
  online: boolean;
}) {
  const { t } = useTranslation('savings');
  const [creating, setCreating] = useState(false);
  return (
    <>
      {objective.savings_plans === 0 ? (
        <Stack gap={2}>
          <Text variant="bodySm" tone="muted">
            {t('intro')}
          </Text>
          <Stack direction="horizontal" justify="end">
            <Button
              type="button"
              variant="secondary"
              icon={Plus}
              {...blockedBy(online ? undefined : t('offlineReason'))}
              onClick={() => setCreating(true)}
            >
              {t('create')}
            </Button>
          </Stack>
        </Stack>
      ) : null}
      {creating ? (
        <PlanDialog
          objective={objective}
          list={undefined}
          today={today}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}
