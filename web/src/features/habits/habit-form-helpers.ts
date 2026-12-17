import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DEFAULT_LIMITS,
  makeHabitFormSchema,
  usesQuickAdds,
  type HabitFormValues,
} from '@/features/habits/habit-form-schema';
import { useEnums } from '@/shared/api/enums';
import { unitSymbolKey } from '@/shared/lib/format';
import type { HabitCardData } from '@/shared/ui/organisms/habit-card';

/** The form schema with the contract limits of `GET /enums` (contract defaults until they load). */
export function useHabitFormSchema() {
  const enums = useEnums();
  const checkinLabelMax = enums.data?.limits.checkin_label_max ?? DEFAULT_LIMITS.checkinLabelMax;
  const quickAddsMax = enums.data?.limits.quick_adds_max ?? DEFAULT_LIMITS.quickAddsMax;
  return useMemo(
    () => makeHabitFormSchema({ checkinLabelMax, quickAddsMax }),
    [checkinLabelMax, quickAddsMax],
  );
}

/** Short unit label of the handoff (`common:units.*`), empty for `check`. */
export function useUnitLabel() {
  const { t } = useTranslation('common');
  return (unit: string) => {
    const key = unitSymbolKey[unit as keyof typeof unitSymbolKey];
    return key ? t(`common:units.${key}`) : '';
  };
}

/** The habit card the create and edit forms preview, built from the form values. */
export function previewHabit(
  values: HabitFormValues,
  {
    title,
    unitLabel,
    category,
  }: { title: string; unitLabel: string; category: HabitCardData['category'] },
): HabitCardData {
  const negative = values.kind === 'negative';
  return {
    id: 'preview',
    title,
    kind: negative
      ? 'negative'
      : values.link_type === 'calendar'
        ? 'calendar'
        : values.unit === 'check'
          ? values.checkins_per_day > 1
            ? 'multi'
            : 'check'
          : 'quantity',
    category,
    unitLabel,
    min: values.minimum ?? 0,
    goal: values.target ?? values.minimum ?? 0,
    value: 0,
    streak: 0,
    negativeWhat: values.title,
    segments: Array.from({ length: values.checkins_per_day }, (_, i) => ({
      label: values.checkin_labels[i]?.trim() || String(i + 1),
      done: false,
    })),
    quickAdds: usesQuickAdds(values) ? values.quick_adds : undefined,
  };
}
