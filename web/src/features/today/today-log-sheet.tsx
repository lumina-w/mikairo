import { LogSheet, type LogSheetLog, type LogSheetNumberField } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { moneyFactor } from '@/features/onboarding/first-habit';
import { logShortcuts } from '@/features/today/log-shortcuts';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { TodayLogs } from '@/features/today/today-logs';
import { type HabitLog, type LogEntry, logsOf, type TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant, formatLocalDate, hourIn } from '@/shared/lib/dates';
import { sumDecimal } from '@/shared/lib/format';

type MeasureUnit = components['schemas']['MeasureUnit'];
type Currency = components['schemas']['Currency'];
type Moment = components['schemas']['Moment'];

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

/** The moment of the day it is now, where the habit has it. */
function momentNow(moments: readonly Moment[] | null | undefined, timeZone: string) {
  const hour = hourIn(timeZone);
  const now: Moment = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  return moments?.includes(now) ? now : undefined;
}

function numberField(
  t: TFunction,
  kind: 'value' | 'valueQuit' | 'extra',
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
 * moment when the habit has them and a note, with shortcuts for the levels of the day. It logs the
 * day Today shows, never another (R1), and today it starts on the moment it is now. A habit that sums
 * its logs shows the ones of the day over the value, to edit or delete, and how the day ends.
 */
export function TodayLogSheet({
  item,
  day,
  today,
  timeZone,
  onClose,
  onSave,
  onDelete,
}: {
  item: TodayHabit | null;
  day: string;
  today: string;
  timeZone: string;
  onClose: () => void;
  /** With `edited`, the entry takes the place of that log. */
  onSave: (item: TodayHabit, entry: LogEntry, edited?: HabitLog) => void;
  onDelete: (item: TodayHabit, log: HabitLog) => void;
}) {
  const { t, i18n } = useTranslation(['today', 'onboarding', 'habitForm', 'habitDetail']);
  const locale = i18n.language;
  const habit = item?.habit;
  const quit = habit?.kind === 'negative';
  const unit = typedUnit(habit?.unit ?? 'times', habit?.currency ?? null, t);
  const extra = habit?.extra_unit ? typedUnit(habit.extra_unit, habit.currency, t) : null;

  const [picked, setPicked] = useState<HabitLog>();
  const edited = picked?.habit === habit?.id ? picked : undefined;
  const logs = useLiveQuery(
    async () => (habit?.repeatable ? logsOf(habit.id, day) : []),
    [habit?.id, habit?.repeatable, day],
  );
  const shortcuts = item && !edited ? logShortcuts(item, t, locale) : undefined;
  // The view knows logs of the day that have not reached this device.
  const rest = sumDecimal([item?.today.total_value ?? 0, -(edited?.value ?? 0)]);
  const summed = habit?.repeatable && (edited !== undefined || rest > 0);
  const moment = edited
    ? (edited.moment ?? undefined)
    : day === today
      ? momentNow(habit?.moments, timeZone)
      : undefined;
  const close = () => {
    setPicked(undefined);
    onClose();
  };

  const save = (log: LogSheetLog) => {
    if (!item) return;
    setPicked(undefined);
    const entry = {
      value: Math.round(log.value * unit.factor),
      extraValue:
        log.extraValue === null || !extra ? null : Math.round(log.extraValue * extra.factor),
      moment: log.moment,
      note: log.note,
      localDate: log.localDate,
    };
    if (edited) onSave(item, entry, edited);
    else onSave(item, entry);
  };

  return (
    <LogSheet
      open={item !== null}
      title={t(edited ? 'sheet.logs.editing' : quit ? 'sheet.titleQuit' : 'sheet.title', {
        habit: habit?.title ?? '',
      })}
      {...(edited
        ? {
            logId: edited.id,
            defaultValue: edited.value / unit.factor,
            defaultNote: edited.note ?? '',
            ...(edited.extra_value !== null && extra
              ? { defaultExtraValue: edited.extra_value / extra.factor }
              : {}),
          }
        : {})}
      {...(item && habit && !edited && logs?.length
        ? {
            logged: (
              <TodayLogs
                key={habit.id}
                habit={habit}
                logs={logs}
                timeZone={timeZone}
                onEdit={setPicked}
                onDelete={(log) => onDelete(item, log)}
              />
            ),
          }
        : {})}
      {...(habit && summed
        ? {
            resultText: (value: number) =>
              t(edited ? 'sheet.logs.resultEdit' : 'sheet.logs.result', {
                total: amountText(
                  sumDecimal([rest, Math.round(value * unit.factor)]),
                  habit.unit,
                  habit.currency,
                  t,
                  locale,
                ),
              }),
          }
        : {})}
      description={
        edited
          ? t('sheet.logs.editingAt', {
              when: formatInstant(edited.client_created_at, timeZone, locale, {
                hour: 'numeric',
                minute: '2-digit',
              }),
            })
          : t(day === today ? 'sheet.dayToday' : 'sheet.dayOther', {
              date: formatLocalDate(day, locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }),
            })
      }
      closeLabel={t('sheet.close')}
      cancelLabel={t('sheet.cancel')}
      saveLabel={t('sheet.save')}
      locale={locale}
      today={today}
      defaultDate={day}
      {...(moment ? { defaultMoment: moment } : {})}
      valueField={numberField(t, quit ? 'valueQuit' : 'value', unit)}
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
      noteField={{
        label: t('sheet.note.label'),
        helper: t('sheet.note.helper'),
        placeholder: t('sheet.note.placeholder'),
        counterLabel: (length, max) => t('sheet.note.counter', { length, max }),
      }}
      onClose={close}
      onSave={save}
    />
  );
}
