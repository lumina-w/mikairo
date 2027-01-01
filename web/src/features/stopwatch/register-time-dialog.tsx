import {
  Button,
  NumberWithUnit,
  RadioCardGroup,
  SelectField,
  StepDialog,
  StepDialogFields,
  Text,
} from '@mikairo/ui';
import { ArrowRight, Check, PencilLine, Play, Timer } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import { disabledBy } from '@/features/stopwatch/disabled-by';
import { categoryOf } from '@/features/stopwatch/habit-category';
import { LogFields } from '@/features/stopwatch/log-fields';
import { asksAmount, mainValue, MAX_RUN_MINUTES } from '@/features/stopwatch/stopwatch-time';
import type { StopInput } from '@/features/stopwatch/use-stopwatch';
import type { components } from '@/shared/api/schema.gen';

type Habit = components['schemas']['Habit'];
type Moment = components['schemas']['Moment'];
/** Time it from now, or log minutes already done. */
type Mode = 'done' | 'now';

const STEPS = ['habit', 'time'] as const;

const validMinutes = (minutes: number | null) =>
  minutes !== null && Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_RUN_MINUTES;

/**
 * "Log time" (flow 09): the habit, which is required, and how to log it. Timing it now starts from
 * there; the minutes already done take a second step and go on today.
 */
export function RegisterTimeDialog({
  habits,
  branches,
  blockOf,
  running,
  onStart,
  onLog,
  onClose,
}: {
  habits: readonly Habit[];
  branches: ReadonlyMap<string, Branch>;
  /** Why a habit takes no time today. */
  blockOf: (habit: Habit) => string | undefined;
  /** Why the stopwatch cannot start: another run is open. */
  running: string | undefined;
  onStart: (habit: Habit) => Promise<void>;
  onLog: (habit: Habit, input: StopInput) => Promise<void>;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['stopwatch', 'onboarding']);
  const locale = i18n.language;
  const [step, setStep] = useState<(typeof STEPS)[number]>('habit');
  const [picked, setPicked] = useState('');
  const [chosen, setChosen] = useState<Mode>('now');
  const [minutes, setMinutes] = useState<number | null>(null);
  const [value, setValue] = useState<number | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const habit = habits.find(({ id }) => id === picked);
  const category = habit && categoryOf(branches.get(habit.subcategory), locale);
  // Only the minutes already done reach the second step. The run this dialog starts shows as open
  // before it closes, and must not change the mode.
  const mode: Mode = step === 'time' || (running && !saving) ? 'done' : chosen;

  const problemOf = (item: Habit | undefined) => {
    if (!item) return t('register.pickFirst');
    const block = blockOf(item);
    if (block) return block;
    if (step === 'habit' || mode === 'now') return undefined;
    if (!validMinutes(minutes)) return t('register.minutesMissing');
    return asksAmount(item) && (value === null || value < 0)
      ? t('stopSheet.valueMissing')
      : undefined;
  };
  const problem = problemOf(habit);

  const submit = async () => {
    if (!habit || problem || saving) return;
    if (step === 'habit' && mode === 'done') {
      setStep('time');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'now') await onStart(habit);
      else if (minutes !== null)
        await onLog(habit, {
          minutes,
          value: mainValue(habit, value),
          moment,
          note,
        });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const pick = (id: string) => {
    if (id === picked) return;
    setPicked(id);
    // The amount and the moment belong to the habit they were typed for.
    setValue(null);
    setMoment(null);
  };

  const position = STEPS.indexOf(step) + 1;
  const total = mode === 'now' ? 1 : STEPS.length;
  const goesOn = step === 'habit' && mode === 'done';
  return createPortal(
    <StepDialog
      open
      compact
      title={t('register.title')}
      closeLabel={t('register.close')}
      busy={saving}
      {...(saving ? { closeDisabledReason: t('stopSheet.saving') } : {})}
      progress={{
        name: t('register.steps.name'),
        label: t('register.steps.progress', {
          step: position,
          total,
          name: t(`register.steps.${step}`),
        }),
        step: position,
        total,
      }}
      {...(step === 'time'
        ? { back: { label: t('register.back'), onBack: () => setStep('habit') } }
        : {})}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      actions={
        <Button
          type="submit"
          icon={goesOn ? ArrowRight : mode === 'now' ? Play : Check}
          {...(saving
            ? { loading: true as const, loadingReason: t('stopSheet.saving') }
            : problem
              ? { disabled: true as const, disabledReason: problem }
              : {})}
        >
          {goesOn ? t('register.next') : mode === 'now' ? t('panel.start') : t('stopSheet.save')}
        </Button>
      }
    >
      {step === 'habit' || !habit ? (
        <>
          <SelectField
            label={t('picker.legend')}
            placeholder={t('picker.placeholder')}
            required
            value={picked}
            onValueChange={pick}
            options={habits.map((item) => {
              const place = categoryOf(branches.get(item.subcategory), locale);
              return {
                value: item.id,
                label: item.title,
                ...(place ? { description: place.path } : {}),
                ...disabledBy(blockOf(item)),
              };
            })}
            filterable
            labels={{
              empty: t('register.search.empty'),
              filter: t('register.search.label'),
              results: (count) => t('register.search.results', { count }),
            }}
          />
          <RadioCardGroup
            legend={t('register.mode.legend')}
            size="sm"
            columns={2}
            value={mode}
            onValueChange={(next) => setChosen(next as Mode)}
            options={[
              {
                value: 'now',
                icon: Timer,
                label: t('register.mode.now'),
                description: t('register.mode.nowHelp'),
                ...disabledBy(running),
              },
              {
                value: 'done',
                icon: PencilLine,
                label: t('register.mode.done'),
                description: t('register.mode.doneHelp'),
              },
            ]}
          />
        </>
      ) : (
        <>
          <Text as="p" variant="bodySm" tone="muted">
            {[habit.title, category?.path].filter(Boolean).join(' · ')}
          </Text>
          <LogFields
            habit={habit}
            minutes={
              <NumberWithUnit
                label={t('stopSheet.minutes')}
                helper={t('register.minutesHelper')}
                placeholder="25"
                unit={t('onboarding:firstHabit.units.minutes.short')}
                locale={locale}
                decimals={0}
                min={1}
                max={MAX_RUN_MINUTES}
                required
                value={minutes}
                onValueChange={setMinutes}
                errorMessages={{
                  valueMissing: t('register.minutesMissing'),
                  badInput: t('register.minutesMissing'),
                  rangeUnderflow: t('register.minutesMissing'),
                  rangeOverflow: t('register.minutesMissing'),
                }}
              />
            }
            value={value}
            moment={moment}
            note={note}
            onValueChange={setValue}
            onMomentChange={setMoment}
            onNoteChange={setNote}
          />
        </>
      )}
    </StepDialog>,
    document.body,
  );
}
