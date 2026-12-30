import { ReadingSheet, toast } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { moneyScale, useSavingsText } from '@/features/savings/savings-text';
import type { MovementTarget } from '@/features/savings/movement-target';
import { type SavingsClock, useMovementActions } from '@/features/savings/use-savings';
import { formatLocalDate, type LocalDate, weekStartDayOn } from '@/shared/lib/dates';

/** Records money put aside or taken out (flow 24, steps 4 and 5). It works without a connection. */
export function MovementSheet({
  target,
  clock,
  onClose,
}: {
  target: MovementTarget;
  clock: SavingsClock;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['savings', 'habitForm']);
  const { currency, available } = target;
  const { money } = useSavingsText(currency);
  const { record } = useMovementActions(clock);
  const [error, setError] = useState<string>();
  const kind = available === undefined ? 'add' : 'take';
  const scale = moneyScale(currency);
  const day = (date: LocalDate) =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'short' });
  const last = target.lastDay < clock.today ? target.lastDay : clock.today;
  const range = t('sheet.range', { from: day(target.firstDay), to: day(last) });
  return (
    <ReadingSheet
      open
      title={t(`sheet.${kind}.title`, { name: target.name })}
      description={
        available === undefined
          ? t('sheet.add.about')
          : t('sheet.take.about', { amount: money(available) })
      }
      locale={i18n.language}
      today={clock.today}
      firstDay={target.firstDay}
      deadline={target.lastDay}
      {...(target.suggested > 0 ? { defaultValue: Math.ceil(target.suggested / scale) } : {})}
      saveLabel={t('save')}
      cancelLabel={t('cancel')}
      closeLabel={t('dismiss')}
      {...(error ? { errors: { value: error } } : {})}
      onValueChange={() => setError(undefined)}
      valueField={{
        label: t('sheet.amount'),
        helper: t(`sheet.${kind}.help`),
        placeholder: t('form.totalPlaceholder'),
        unit: currency.toUpperCase(),
        ...(available === undefined ? {} : { max: Math.floor(available / scale) }),
        errorMessages: {
          valueMissing: t('sheet.missing'),
          badInput: t('sheet.missing'),
          rangeUnderflow: t('sheet.missing'),
          rangeOverflow: t('sheet.tooMuch', { amount: money(available ?? 0) }),
        },
      }}
      dateField={{
        label: t('sheet.date'),
        helper: t('sheet.dateHelp'),
        placeholder: t('form.deadlinePlaceholder'),
        calendar: {
          labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
          weekStartDay: weekStartDayOn(clock.today, clock.weekRule),
        },
        outOfRangeReason: range,
        errorMessages: { valueMissing: range, rangeUnderflow: range, rangeOverflow: range },
      }}
      noteField={{
        label: t('sheet.note'),
        helper: t('optional'),
        placeholder: t('sheet.notePlaceholder'),
        counterLabel: (count, max) => t('counter', { count, max }),
      }}
      onClose={onClose}
      onSave={({ value, localDate, note }) => {
        if (value === 0) {
          setError(t('sheet.missing'));
          return;
        }
        void record({
          plan: target.plan,
          amount: (kind === 'add' ? 1 : -1) * value * scale,
          local_date: localDate,
          note,
        }).then(() => {
          toast(t(`sheet.${kind}.saved`, { amount: money(value * scale) }), { tone: 'success' });
          onClose();
        });
      }}
    />
  );
}
