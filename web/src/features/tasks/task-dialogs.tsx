import {
  Banner,
  CheckboxGroup,
  Dialog,
  FormField,
  SelectField,
  Stack,
  StepDialogFields,
  Text,
  toast,
} from '@mikairo/ui';
import { ArrowRight, Check } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Task } from '@/features/tasks/task-ticks';
import {
  type TaskList,
  type TaskOwner,
  useMoveTasks,
  useTaskActions,
} from '@/features/tasks/use-tasks';
import { type LocalDate } from '@/shared/lib/dates';

const LOOSE = 'none';

/** A later checkpoint pending tasks can go to. */
export interface MoveTarget {
  id: string;
  name: string;
}

function Failure({ message }: { message: string | undefined }) {
  const { t } = useTranslation('tasks');
  if (!message) return null;
  return (
    <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
      {message}
    </Banner>
  );
}

/** Adds a task with its description, day and section, or changes one (flow 22, step 2). */
export function TaskDialog({
  owner,
  list,
  task,
  stage: section,
  today,
  explain,
  onClose,
}: {
  owner: TaskOwner;
  list: TaskList;
  /** The task to change; without one it adds one. */
  task: Task | undefined;
  /** The section a new task starts in. */
  stage?: string | undefined;
  today: LocalDate;
  explain: (error: unknown) => string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['tasks', 'habitForm']);
  const { addTask, updateTask } = useTaskActions(owner);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [stage, setStage] = useState(task?.stage ?? section ?? LOOSE);
  const [due, setDue] = useState(task?.due_date ?? '');
  const dayField = useRef<HTMLInputElement>(null);
  const inside = !due || (due >= list.first_day && due <= list.last_day);
  const reason = !title.trim()
    ? t('form.titleRequired')
    : inside
      ? undefined
      : t('form.dateOutside');
  const error = addTask.error ?? updateTask.error;
  const save = () => {
    // The browser reports a half typed date as an empty value: saving it would drop the day.
    if (dayField.current?.validity.badInput) {
      dayField.current.focus();
      return;
    }
    const body = {
      title: title.trim(),
      description: description.trim() || null,
      stage: stage === LOOSE ? null : stage,
      due_date: due || null,
    };
    const done = {
      onSuccess: () => {
        toast(t(task ? 'form.saved' : 'form.added'), { tone: 'success' });
        onClose();
      },
    };
    if (task) updateTask.mutate({ id: task.id, body }, done);
    else addTask.mutate(body, done);
  };
  return (
    <Dialog
      open
      size="lg"
      title={t(task ? 'form.edit' : 'form.new')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(addTask.isPending || updateTask.isPending ? { loadingReason: t('saving') } : {}),
          ...(reason ? { disabledReason: reason } : {}),
          onSelect: save,
        },
      ]}
    >
      <Stack gap={4}>
        <Failure message={error ? explain(error) : undefined} />
        <FormField
          label={t('form.title')}
          placeholder={t('form.titlePlaceholder')}
          required
          maxLength={120}
          counterLabel={(count, max) => t('counter', { length: count, max })}
          errorMessages={{ valueMissing: t('form.titleRequired') }}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <FormField
          type="multiline"
          rows={2}
          label={t('form.description')}
          placeholder={t('form.descriptionPlaceholder')}
          maxLength={280}
          counterLabel={(count, max) => t('counter', { length: count, max })}
          errorMessages={{}}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <StepDialogFields>
          <FormField
            ref={dayField}
            type="date"
            calendar={{
              labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
              locale: i18n.language,
              today,
            }}
            label={t('form.date')}
            helper={t('form.dateHelp')}
            placeholder={t('form.datePlaceholder')}
            min={list.first_day}
            max={list.last_day}
            outOfRangeReason={t('form.dateOutside')}
            errorMessages={{
              badInput: t('form.dateOutside'),
              rangeUnderflow: t('form.dateOutside'),
              rangeOverflow: t('form.dateOutside'),
            }}
            value={due}
            onChange={(event) => setDue(event.target.value)}
          />
          {list.stages.length > 0 ? (
            <SelectField
              label={t('form.stage')}
              placeholder={t('form.stage')}
              labels={{ empty: t('form.stageNone') }}
              value={stage}
              onValueChange={setStage}
              options={[
                { value: LOOSE, label: t('form.stageNone') },
                ...list.stages.map((row) => ({ value: row.id, label: row.title })),
              ]}
            />
          ) : null}
        </StepDialogFields>
      </Stack>
    </Dialog>
  );
}

/** Adds a section to the list (flow 22, step 3). */
export function StageDialog({
  owner,
  explain,
  onClose,
}: {
  owner: TaskOwner;
  explain: (error: unknown) => string;
  onClose: () => void;
}) {
  const { t } = useTranslation('tasks');
  const { addStage } = useTaskActions(owner);
  const [title, setTitle] = useState('');
  const reason = title.trim() ? undefined : t('stage.required');
  const save = () => {
    if (reason || addStage.isPending) return;
    addStage.mutate(title.trim(), {
      onSuccess: () => {
        toast(t('stage.added'), { tone: 'success' });
        onClose();
      },
    });
  };
  return (
    <Dialog
      open
      size="sm"
      title={t('stage.new')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(addStage.isPending ? { loadingReason: t('saving') } : {}),
          ...(reason ? { disabledReason: reason } : {}),
          onSelect: save,
        },
      ]}
    >
      <Stack
        as="form"
        gap={4}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Failure message={addStage.error ? explain(addStage.error) : undefined} />
        <FormField
          label={t('stage.placeholder')}
          placeholder={t('stage.example')}
          helper={t('stage.help')}
          required
          maxLength={80}
          counterLabel={(count, max) => t('counter', { length: count, max })}
          errorMessages={{ valueMissing: t('stage.required') }}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Stack>
    </Dialog>
  );
}

/** Takes the pending tasks of a closed list to a later checkpoint (flow 22, step 9). */
export function MoveTasksDialog({
  pending,
  targets,
  explain,
  onClose,
}: {
  pending: readonly Pick<Task, 'id' | 'title'>[];
  targets: readonly MoveTarget[];
  explain: (error: unknown) => string;
  onClose: () => void;
}) {
  const { t } = useTranslation('tasks');
  const move = useMoveTasks();
  const [chosen, setChosen] = useState(pending.map((task) => task.id));
  const [target, setTarget] = useState(targets[0]?.id ?? '');
  return (
    <Dialog
      open
      size="lg"
      title={t('move.title')}
      description={t('move.help')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: ArrowRight,
          label: t('move.confirm'),
          ...(move.isPending ? { loadingReason: t('saving') } : {}),
          ...(chosen.length === 0 ? { disabledReason: t('move.nothing') } : {}),
          onSelect: () =>
            move.mutate(
              { checkpoint: target, tasks: chosen },
              {
                onSuccess: () => {
                  toast(t('move.done', { count: chosen.length }), { tone: 'success' });
                  onClose();
                },
              },
            ),
        },
      ]}
    >
      <Stack gap={4}>
        <Failure message={move.error ? explain(move.error) : undefined} />
        <StepDialogFields>
          <SelectField
            label={t('move.target')}
            placeholder={t('move.target')}
            labels={{ empty: t('move.noTarget') }}
            required
            value={target}
            onValueChange={setTarget}
            options={targets.map(({ id, name }) => ({ value: id, label: name }))}
          />
        </StepDialogFields>
        <Stack gap={2}>
          <CheckboxGroup
            legend={t('move.which')}
            name="move-tasks"
            labels={{ counter: (count) => t('move.count', { count }), maxReached: '' }}
            value={chosen}
            onValueChange={setChosen}
            options={pending.map((task) => ({ value: task.id, label: task.title }))}
          />
          <Text variant="caption" tone="muted">
            {t('move.dateNote')}
          </Text>
        </Stack>
      </Stack>
    </Dialog>
  );
}
