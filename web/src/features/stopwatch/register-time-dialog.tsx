import {
  Button,
  type HabitPickerItem,
  HabitPickerList,
  NumberWithUnit,
  RadioCardGroup,
  StepDialog,
  Text,
} from '@mikairo/ui';
import { ArrowRight, Check, PencilLine, Play, Timer } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import { categoryOf } from '@/features/stopwatch/habit-category';
import { LogFields } from '@/features/stopwatch/log-fields';
import { MAX_RUN_MINUTES } from '@/features/stopwatch/stopwatch-time';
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
 * "Log time" (flow 09): first the habit, which is required, then either the stopwatch from now or
 * the minutes already done, logged on today.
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
  const mode: Mode = running ? 'done' : chosen;

  const problemOf = (item: Habit | undefined) => {
    if (!item) return t('register.pickFirst');
    const block = blockOf(item);
    if (block) return block;
    if (step === 'habit' || mode === 'now') return undefined;
    if (!validMinutes(minutes)) return t('register.minutesMissing');
    return item.unit !== 'minutes' && (value === null || value < 0)
      ? t('stopSheet.valueMissing')
      : undefined;
  };
  const problem = problemOf(habit);

  const submit = async () => {
    if (!habit || problem || saving) return;
    if (step === 'habit') {
      setStep('time');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'now') await onStart(habit);
      else if (minutes !== null)
        await onLog(habit, {
          minutes,
          value: habit.unit === 'minutes' ? null : value,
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
          total: STEPS.length,
          name: t(`register.steps.${step}`),
        }),
        step: position,
        total: STEPS.length,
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
          icon={step === 'habit' ? ArrowRight : mode === 'now' ? Play : Check}
          {...(saving
            ? { loading: true as const, loadingReason: t('stopSheet.saving') }
            : problem
              ? { disabled: true as const, disabledReason: problem }
              : {})}
        >
          {step === 'habit'
            ? t('register.next')
            : mode === 'now'
              ? t('panel.start')
              : t('stopSheet.save')}
        </Button>
      }
    >
      {step === 'habit' || !habit ? (
        <HabitPickerList
          mode="single"
          legend={t('picker.legend')}
          emptyLabel={t('picker.empty')}
          searchLabel={t('register.search.label')}
          searchPlaceholder={t('register.search.placeholder')}
          searchClearLabel={t('register.search.clear')}
          noMatchesLabel={t('register.search.empty')}
          searchResultsLabel={(count) => t('register.search.results', { count })}
          locale={locale}
          value={picked}
          onValueChange={pick}
          habits={habits.map((item): HabitPickerItem => {
            const place = categoryOf(branches.get(item.subcategory), locale);
            const reason = blockOf(item);
            return {
              id: item.id,
              name: item.title,
              color: place?.color ?? 'slate',
              ...(place ? { meta: place.path } : {}),
              ...(reason ? { disabled: true, disabledReason: reason } : {}),
            };
          })}
        />
      ) : (
        <>
          <Text as="p" variant="bodySm" tone="muted">
            {[habit.title, category?.path].filter(Boolean).join(' · ')}
          </Text>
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
                ...(running ? { disabled: true as const, disabledReason: running } : {}),
              },
              {
                value: 'done',
                icon: PencilLine,
                label: t('register.mode.done'),
                description: t('register.mode.doneHelp'),
              },
            ]}
          />
          {mode === 'done' ? (
            <>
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
              <LogFields
                habit={habit}
                value={value}
                moment={moment}
                note={note}
                onValueChange={setValue}
                onMomentChange={setMoment}
                onNoteChange={setNote}
              />
            </>
          ) : null}
        </>
      )}
    </StepDialog>,
    document.body,
  );
}
