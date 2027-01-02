import { FormField } from '@mikairo/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { unitScale } from '@/features/goals/goal-metric-format';
import { EXPECTED_TEXT_MAX, isExpectedValid } from '@/features/vision/objective-draft';
import type { Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';

/** What an objective is expected to have at the end of a period, and why it cannot be saved yet. */
export function useExpectedField(
  objective: Objective | undefined,
  value: string,
  onChange: (value: string) => void,
): { field: ReactNode; reason: string | undefined } {
  const { t } = useTranslation('vision');
  const { amount } = useVisionText();
  if (!objective) return { field: null, reason: undefined };
  if (objective.type === 'achievement')
    return {
      reason: value.trim() ? undefined : t('checkpoint.textRequired'),
      field: (
        <FormField
          type="multiline"
          rows={2}
          label={t('checkpoint.expectedText')}
          placeholder={t('form.expectedTextPlaceholder')}
          required
          maxLength={EXPECTED_TEXT_MAX}
          counterLabel={(count, max) => t('counter', { count, max })}
          errorMessages={{ valueMissing: t('checkpoint.textRequired') }}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ),
    };
  const scale = unitScale(objective);
  const limits = {
    start: String((objective.start_value ?? 0) / scale),
    target: String((objective.target ?? 0) / scale),
  };
  const valid = isExpectedValid(limits, value);
  const range = t('checkpoint.range', {
    start: amount(objective, objective.start_value ?? 0),
    target: amount(objective, objective.target ?? 0),
  });
  return {
    reason: valid ? undefined : range,
    field: (
      <FormField
        type="number"
        min={0}
        step={1}
        label={t('checkpoint.expectedValue')}
        placeholder={t('form.expectedPlaceholder')}
        helper={range}
        required
        errorMessages={{ valueMissing: range, badInput: range }}
        error={value && !valid ? range : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    ),
  };
}
