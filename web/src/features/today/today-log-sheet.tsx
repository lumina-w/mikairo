import { LogSheet, type LogSheetLog, type LogSheetNumberField } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { moneyFactor } from '@/features/onboarding/first-habit';
import { logShortcuts } from '@/features/today/log-shortcuts';
import type { LogEntry, TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal } from '@/shared/lib/dates';

type MeasureUnit = components['schemas']['MeasureUnit'];
type Currency = components['schemas']['Currency'];

/** How a unit is typed: its short name, its decimals and the factor to its base unit (USD in cents). */
function typedUnit(unit: MeasureUnit, currency: Currency | null, t: TFunction) {
  const code = currency ?? 'cop';
  const factor = moneyFactor(unit, code);
  return {
    decimals: factor === 1 ? 0 : 2,
    factor,
    short: unit === 'money' ? code.toUpperCase() : t(`onboarding:firstHabit.units.${unit}.short`),
  };
}

function numberField(
  t: TFunction,
  kind: 'value' | 'extra',
  unit: ReturnType<typeof typedUnit>,
): LogSheetNumberField {
  return {
    label: t(`sheet.${kind}.label`),
    helper: t(`sheet.${kind}.helper`),
    placeholder: t(`sheet.${kind}.placeholder`),
    unit: unit.short,
    decimals: unit.decimals,
    errorMessages: {
      valueMissing: t('sheet.errors.valueMissing'),
      badInput: t('sheet.errors.badInput'),
      rangeUnderflow: t('sheet.errors.rangeUnderflow'),
      rangeOverflow: t('sheet.errors.badInput'),
    },
  };
}

/**
 * The log sheet of flow 08 for one Today habit: the value in its unit, the extra value and the
 * moment when the habit has them, the day from its first day to tomorrow (R1) and a note, with
 * shortcuts for the levels of the day. It starts on the day Today shows.
 */
export function TodayLogSheet({
  item,
  day,
  today,
  weekStartDay,
  onClose,
  onSave,
}: {
  item: TodayHabit | null;
  day: string;
  today: string;
  weekStartDay: number;
  onClose: () => void;
  onSave: (item: TodayHabit, entry: LogEntry) => void;
}) {
  const { t, i18n } = useTranslation(['today', 'onboarding', 'habitForm', 'habitDetail']);
  const locale = i18n.language;
  const habit = item?.habit;
  const unit = typedUnit(habit?.unit ?? 'times', habit?.currency ?? null, t);
  const extra = habit?.extra_unit ? typedUnit(habit.extra_unit, habit.currency, t) : null;

  const shortcuts = item ? logShortcuts(item, t, locale) : undefined;

  const save = (log: LogSheetLog) => {
    if (!item) return;
    onSave(item, {
      value: Math.round(log.value * unit.factor),
      extraValue:
        log.extraValue === null || !extra ? null : Math.round(log.extraValue * extra.factor),
      moment: log.moment,
      note: log.note,
      localDate: log.localDate,
    });
  };

  return (
    <LogSheet
      open={item !== null}
      title={t('sheet.title', { habit: habit?.title ?? '' })}
      closeLabel={t('sheet.close')}
      cancelLabel={t('sheet.cancel')}
      saveLabel={t('sheet.save')}
      locale={locale}
      today={today}
      defaultDate={day}
      firstDay={habit?.start_date ?? today}
      lastDay={addDaysLocal(today, 1)}
      valueField={numberField(t, 'value', unit)}
      {...(shortcuts
        ? {
            shortcutField: {
              label: shortcuts.label,
              options: shortcuts.options.map((option) => ({
                label: option.label,
                value: option.value / unit.factor,
              })),
            },
          }
        : {})}
      {...(extra ? { extraField: numberField(t, 'extra', extra) } : {})}
      {...(habit?.moments
        ? {
            momentField: {
              label: t('sheet.moment.label'),
              noneLabel: t('sheet.moment.none'),
              options: habit.moments.map((moment) => ({
                value: moment,
                label: t(`card.segments.${moment}`),
              })),
            },
          }
        : {})}
      dateField={{
        label: t('sheet.date.label'),
        helper: t('sheet.date.helper'),
        placeholder: t('sheet.date.placeholder'),
        outOfRangeReason: t('sheet.date.invalid'),
        calendar: {
          labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
          weekStartDay,
        },
        errorMessages: {
          valueMissing: t('sheet.date.invalid'),
          rangeUnderflow: t('sheet.date.invalid'),
          rangeOverflow: t('sheet.date.invalid'),
        },
      }}
      noteField={{
        label: t('sheet.note.label'),
        helper: t('sheet.note.helper'),
        placeholder: t('sheet.note.placeholder'),
        counterLabel: (length, max) => t('sheet.note.counter', { length, max }),
      }}
      onClose={onClose}
      onSave={save}
    />
  );
}
