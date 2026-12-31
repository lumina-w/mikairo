import { Banner, Dialog, FormField, Stack, Text, toast } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { newMetric } from '@/features/goals/goal-draft';
import { unitScale } from '@/features/goals/goal-metric-format';
import { MetricNumbers } from '@/features/goals/metric-editor';
import { type BalanceObjective, useCarryObjective } from '@/features/vision/use-balance';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';

/** Whether the target is a whole number beyond the value of today, in the way it goes. */
function isBeyond({ direction, unit }: BalanceObjective, target: string, start: number): boolean {
  if (!/^\d+$/.test(target.trim())) return false;
  const value = Number(target);
  if (unit === 'percent' && value > 100) return false;
  return direction === 'down' ? value < start : value > start;
}

/** Takes an objective to the next year, once the user confirms its target and its deadline. */
export function CarryDialog({
  objective,
  year,
  today,
  onClose,
}: {
  objective: BalanceObjective;
  /** The year it goes to. */
  year: number;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['vision', 'habitForm']);
  const explain = useVisionError();
  const { amount } = useVisionText();
  const carry = useCarryObjective();
  const measured = objective.unit !== null;
  const scale = unitScale(objective);
  const value = objective.current_value ?? 0;
  const start = value / scale;
  const [target, setTarget] = useState(() => {
    const kept = objective.target === null ? '' : String(objective.target / scale);
    // One already reached needs another target to be worth carrying.
    return isBeyond(objective, kept, start) ? kept : '';
  });
  const [deadline, setDeadline] = useState<LocalDate>(`${year}-12-31`);
  const first = today > `${year}-01-01` ? today : `${year}-01-01`;
  const invalidDate = !deadline || deadline < first || deadline > `${year}-12-31`;
  const reason =
    measured && !isBeyond(objective, target, start)
      ? t('balance.carry.targetBeyond', { value: amount(objective, value) })
      : invalidDate
        ? t('form.deadlineInvalid')
        : undefined;
  return (
    <Dialog
      open
      title={t('balance.carry.title', { year })}
      description={objective.title}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: ArrowRight,
          label: t('balance.carry.action', { year }),
          ...(carry.isPending ? { loadingReason: t('saving') } : {}),
          ...(reason ? { disabledReason: reason } : {}),
          onSelect: () =>
            carry.mutate(
              {
                id: objective.id,
                body: { deadline, ...(measured ? { target: Number(target) * scale } : {}) },
              },
              {
                onSuccess: () => {
                  toast(t('balance.carry.done', { year }), { tone: 'success' });
                  onClose();
                },
              },
            ),
        },
      ]}
    >
      <Stack gap={5}>
        {carry.error ? (
          <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
            {explain(carry.error)}
          </Banner>
        ) : null}
        <Text tone="muted">{t('balance.carry.help')}</Text>
        {measured ? (
          <Stack gap={3}>
            <Text>{t('balance.carry.start', { value: amount(objective, value) })}</Text>
            <MetricNumbers
              // The API works out the minimum, so here it goes with the target.
              metric={{
                ...newMetric(),
                title: objective.title,
                unit: objective.unit ?? '',
                currency: objective.currency ?? 'cop',
                direction: objective.direction ?? 'up',
                start: String(start),
                minimum: target,
                target,
              }}
              names={['target']}
              onChange={(patch) => setTarget(patch.target ?? '')}
            />
          </Stack>
        ) : null}
        <FormField
          type="date"
          calendar={{
            labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
            locale: i18n.language,
            today,
          }}
          label={t('form.deadline')}
          placeholder={t('form.deadlinePlaceholder')}
          min={first}
          max={`${year}-12-31`}
          outOfRangeReason={t('form.deadlineInvalid')}
          required
          errorMessages={{
            valueMissing: t('form.deadlineInvalid'),
            rangeUnderflow: t('form.deadlineInvalid'),
            rangeOverflow: t('form.deadlineInvalid'),
          }}
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
        />
      </Stack>
    </Dialog>
  );
}
