import { StopwatchStopSheet } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogFields } from '@/features/stopwatch/log-fields';
import {
  asksAmount,
  isAmount,
  mainValue,
  measuredMinutes,
  typedAmount,
} from '@/features/stopwatch/stopwatch-time';
import type { StopInput } from '@/features/stopwatch/use-stopwatch';
import type { components } from '@/shared/api/schema.gen';

type Habit = components['schemas']['Habit'];
type Moment = components['schemas']['Moment'];

interface StopSheetProps {
  habit: Habit;
  elapsed: number;
  /** What the day already has, such as "20 of 30 min"; none without a log before this one. */
  logged?: string | undefined;
  onClose: () => void;
  onSave: (input: StopInput) => Promise<void>;
}

/**
 * Step 4 of flow 09: the measured minutes to confirm, what the day already has, the main value,
 * the moment and a note. Mounted on each opening, so it proposes what the run measured until then.
 */
export function StopSheet({ habit, elapsed, logged, onClose, onSave }: StopSheetProps) {
  const { t } = useTranslation('stopwatch');
  const measured = measuredMinutes(elapsed);
  return (
    <TimeSheet
      habit={habit}
      title={t('stopSheet.title')}
      about={[
        t('stopSheet.measured', { count: measured, habit: habit.title }),
        logged ? t('stopSheet.logged', { progress: logged }) : undefined,
      ]
        .filter(Boolean)
        .join(' ')}
      cancelLabel={t('stopSheet.back')}
      initial={{ minutes: measured, value: null, moment: null, note: '' }}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

/** The sheet of a timed log: of a run that stops, or of a log to edit. It starts on `initial`. */
export function TimeSheet({
  habit,
  title,
  about,
  cancelLabel,
  initial,
  onClose,
  onSave,
}: {
  habit: Habit;
  title: string;
  /** What the time is, over the fields. */
  about: string;
  cancelLabel: string;
  /** As a log stores it, as what `onSave` gets: dollars in cents. */
  initial: StopInput;
  onClose: () => void;
  onSave: (input: StopInput) => Promise<void>;
}) {
  const { t, i18n } = useTranslation('stopwatch');
  const locale = i18n.language;
  const [minutes, setMinutes] = useState(initial.minutes);
  const [value, setValue] = useState<number | null>(
    initial.value === null ? null : initial.value / typedAmount(habit).factor,
  );
  const [moment, setMoment] = useState<Moment | null>(initial.moment);
  const [note, setNote] = useState(initial.note);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (asksAmount(habit) && !isAmount(habit, value)) return;
    setSaving(true);
    try {
      await onSave({ minutes, value: mainValue(habit, value), moment, note });
    } finally {
      setSaving(false);
    }
  };

  return (
    <StopwatchStopSheet
      open
      title={title}
      closeLabel={t('stopSheet.close')}
      cancelLabel={cancelLabel}
      saveLabel={t('stopSheet.save')}
      measured={about}
      minutes={minutes}
      minutesLabel={t('stopSheet.minutes')}
      minutesLabels={{
        decrease: t('stopSheet.decrease'),
        increase: t('stopSheet.increase'),
        minimumReached: t('stopSheet.minimumReached'),
        maximumReached: t('stopSheet.maximumReached'),
      }}
      minutesValueText={(formatted, count) =>
        t('stopSheet.minutesText', { value: formatted, count })
      }
      locale={locale}
      onMinutesChange={setMinutes}
      onClose={onClose}
      onSave={() => void save()}
      {...(saving
        ? { saving: true as const, savingReason: t('stopSheet.saving') }
        : { saving: false as const })}
    >
      <LogFields
        habit={habit}
        value={value}
        moment={moment}
        note={note}
        onValueChange={setValue}
        onMomentChange={setMoment}
        onNoteChange={setNote}
      />
    </StopwatchStopSheet>
  );
}
