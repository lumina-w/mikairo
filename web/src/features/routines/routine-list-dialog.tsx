import {
  Banner,
  Button,
  DayPicker,
  Dialog,
  FormField,
  SelectField,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ITEM_MAX,
  ITEMS_MAX,
  type ListDraft,
  linesOf,
  listProblem,
  NAME_MAX,
  type RoutineList,
  type Weekday,
  weekdaysOf,
  withList,
  withoutList,
} from '@/features/routines/routine-week';
import { useSaveRoutine } from '@/features/routines/use-routine';
import type { TaskOwner } from '@/features/tasks/use-tasks';
import type { components } from '@/shared/api/schema.gen';

type Habit = components['schemas']['Habit'];

/**
 * Adds a list to the typical week or changes one (flow 23, steps 2 and 4). Its items are written one
 * per line; more than one day makes a list for each.
 */
export function RoutineListDialog({
  owner,
  lists,
  list,
  day,
  habits,
  weekStart,
  startsOn,
  explain,
  onClose,
}: {
  owner: TaskOwner;
  /** The whole week the change is made on. */
  lists: readonly RoutineList[];
  /** The list to change; without one it adds one. */
  list: RoutineList | undefined;
  /** The day a new list was asked for. */
  day: Weekday | undefined;
  /** The habits linked to the goal or the checkpoint. */
  habits: readonly Habit[];
  weekStart: Weekday;
  /** From which day the change applies, in words. */
  startsOn: string;
  explain: (error: unknown) => string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation('routines');
  const save = useSaveRoutine(owner);
  const free = (habit: Habit) =>
    weekdaysOf(habit).filter(
      (weekday) =>
        !lists.some(
          (other) => other.id !== list?.id && other.habit === habit.id && other.weekday === weekday,
        ),
    );
  const fits = habits.find((habit) => day === undefined || free(habit).includes(day));
  const [draft, setDraft] = useState<ListDraft>(() =>
    list
      ? {
          habit: list.habit,
          days: [list.weekday as Weekday],
          name: list.name,
          text: list.items.map((item) => item.text).join('\n'),
        }
      : {
          habit: (fits ?? habits[0])?.id ?? '',
          days: day && fits ? [day] : [],
          name: '',
          text: '',
        },
  );
  const change = (patch: Partial<ListDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const habit = habits.find((item) => item.id === draft.habit);
  const problem = listProblem(
    draft,
    habit,
    lists.filter((other) => other.id !== list?.id),
  );
  const count = linesOf(draft.text).length;
  const daysError =
    problem === 'notDue' || problem === 'taken' ? t(`form.problem.${problem}`) : undefined;
  const finish = (message: string) => ({
    onSuccess: () => {
      toast(message, { tone: 'success' });
      onClose();
    },
  });
  return (
    <Dialog
      open
      title={t(list ? 'form.edit' : 'form.new')}
      description={t('form.applies', { day: startsOn })}
      closeLabel={t('close')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(save.isPending ? { loadingReason: t('saving') } : {}),
          ...(problem ? { disabledReason: t(`form.problem.${problem}`) } : {}),
          onSelect: () => save.mutate(withList(lists, draft, list), finish(t('form.saved'))),
        },
      ]}
    >
      <Stack gap={4}>
        {save.error ? (
          <Banner tone="error" title={t('saveFailed')} dismissLabel={t('close')} action={null}>
            {explain(save.error)}
          </Banner>
        ) : null}
        <SelectField
          label={t('form.habit')}
          placeholder={t('form.habit')}
          labels={{ empty: t('form.noHabits') }}
          required
          value={habit?.id}
          onValueChange={(value) => change({ habit: value })}
          options={habits.map((item) => ({ value: item.id, label: item.title }))}
        />
        <DayPicker
          label={t('form.days')}
          locale={i18n.language}
          weekStart={weekStart}
          value={draft.days}
          onValueChange={(days: Weekday[]) => change({ days })}
          error={daysError}
        />
        <Text variant="caption" tone="muted">
          {t('form.daysHelp')}
        </Text>
        <FormField
          label={t('form.name')}
          placeholder={t('form.namePlaceholder')}
          required
          maxLength={NAME_MAX}
          counterLabel={(length, max) => t('counter', { length, max })}
          errorMessages={{ valueMissing: t('form.problem.name') }}
          value={draft.name}
          onChange={(event) => change({ name: event.target.value })}
        />
        <FormField
          type="multiline"
          rows={6}
          label={t('form.items')}
          placeholder={t('form.itemsPlaceholder')}
          helper={t('form.itemsHelp', { count, max: ITEMS_MAX })}
          required
          maxLength={ITEMS_MAX * (ITEM_MAX + 1)}
          counterLabel={(length, max) => t('counter', { length, max })}
          errorMessages={{ valueMissing: t('form.problem.items') }}
          error={
            problem === 'tooMany' || problem === 'long' ? t(`form.problem.${problem}`) : undefined
          }
          value={draft.text}
          onChange={(event) => change({ text: event.target.value })}
        />
        {list ? (
          <Stack direction="horizontal">
            <Button
              type="button"
              variant="dangerGhost"
              onClick={() => save.mutate(withoutList(lists, list.id), finish(t('form.deleted')))}
            >
              {t('form.delete')}
            </Button>
          </Stack>
        ) : null}
      </Stack>
    </Dialog>
  );
}
