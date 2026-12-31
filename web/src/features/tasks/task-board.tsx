import {
  Button,
  EmptyState,
  type MenuItem,
  Stack,
  StageHeading,
  type StageHeadingActionsProps,
  type StageHeadingDisabledProps,
  type StageHeadingMove,
  type StageHeadingRenameProps,
  TaskRow,
  type TaskRowActionsProps,
  type TaskRowEditProps,
  type TaskRowMove,
  Text,
  toast,
} from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import {
  type Direction,
  itemsOf,
  moveItem,
  moveStage,
} from '@/features/habits/habit-plan/backlog-order';
import { MoveTasksDialog, type MoveTarget, TaskDialog } from '@/features/tasks/task-dialogs';
import { useTaskText } from '@/features/tasks/task-text';
import type { Task } from '@/features/tasks/task-ticks';
import { useTaskDrag } from '@/features/tasks/use-task-drag';
import {
  takesChanges,
  type TaskList,
  type TaskOwner,
  type TaskStage,
  useTaskActions,
  useTickTask,
} from '@/features/tasks/use-tasks';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * The tasks of a checkpoint or a goal (flow 22): the ones without a section, then the sections
 * side by side, with the done ones folded at the end. `TaskActions`, in the title line above, adds
 * to it. They are edited online and ticked with or without a connection; once the list closes it is
 * read only and its pending tasks can go to a later checkpoint.
 */
export function TaskBoard({
  owner,
  list,
  targets,
  headingLevel = 3,
  today,
  timeZone,
  online,
}: {
  owner: TaskOwner;
  list: TaskList;
  /** The later checkpoints of the objective, where the pending tasks of a closed list can go. */
  targets: readonly MoveTarget[];
  /** The level of its sections, from its place in the page. */
  headingLevel?: 2 | 3;
  today: LocalDate;
  timeZone: string;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('tasks');
  const { dateOf, explain } = useTaskText(today, timeZone);
  const actions = useTaskActions(owner);
  const tick = useTickTask();
  const [renaming, setRenaming] = useState<string>();
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [doneOpen, setDoneOpen] = useState(false);
  const [changing, setChanging] = useState<Task>();
  const [moving, setMoving] = useState(false);
  const ids = useId();
  const locale = i18n.language;

  const { editable } = list;
  const organizes = takesChanges(list, today);
  const offline = online ? undefined : t('offline');
  const edit: StageHeadingDisabledProps = offline
    ? { disabled: true as const, disabledReason: offline }
    : {};
  const rowEdit: TaskRowEditProps = editable
    ? {}
    : { readOnly: true as const, readOnlyReason: t('row.closed') };
  const pending = list.tasks.filter((task) => !task.done_at);
  const done = list.tasks
    .filter((task) => task.done_at)
    .sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));

  const run = <T,>(promise: Promise<T>) => promise.catch((error: unknown) => toast(explain(error)));
  const reorder = (order: ReturnType<typeof moveItem>) => {
    if (order) void run(actions.reorder.mutateAsync({ stages: order.stages, tasks: order.items }));
  };
  const drag = useTaskDrag({ stages: list.stages, items: list.tasks }, ids, (order) =>
    run(actions.reorder.mutateAsync({ stages: order.stages, tasks: order.items })),
  );
  const ordered = drag.list;
  const step = (direction: Direction, order: ReturnType<typeof moveItem>): MenuItem[] =>
    order
      ? [
          {
            value: direction,
            label: t(direction === 'up' ? 'moveUp' : 'moveDown'),
            onSelect: () => reorder(order),
          },
        ]
      : [];

  const menuOf = (task: Task): MenuItem[] => [
    { value: 'edit', label: t('row.edit'), onSelect: () => setChanging(task) },
    ...(task.done_at
      ? []
      : [
          ...step('up', moveItem(ordered, task.id, 'up')),
          ...step('down', moveItem(ordered, task.id, 'down')),
        ]),
    {
      value: 'delete',
      label: t('row.delete'),
      tone: 'danger',
      onSelect: () =>
        void run(actions.deleteTask.mutateAsync(task.id).then(() => toast(t('row.deleted')))),
    },
  ];

  const row = (task: Task) => {
    // Offline the menu and the handle leave: only ticking works, and the notice above says so.
    const canEdit = organizes && online;
    const menu: TaskRowActionsProps = canEdit
      ? { actions: menuOf(task), actionsLabel: t('row.actions', { task: task.title }) }
      : {};
    const move: { move?: TaskRowMove } =
      canEdit && !task.done_at
        ? {
            move: {
              label: t('row.move', { task: task.title }),
              instructions: t('moveInstructions'),
              onMove: (direction) => reorder(moveItem(ordered, task.id, direction)),
              onPointerDown: drag.start('item', task.id),
            },
          }
        : {};
    return (
      <Stack key={task.id} as="li" gap={1}>
        <TaskRow
          title={task.title}
          done={Boolean(task.done_at)}
          onDoneChange={(next) => void tick(task, next)}
          {...dateOf(task, editable)}
          {...rowEdit}
          {...menu}
          {...move}
        />
        {task.description ? (
          <Text variant="caption" tone="muted">
            {task.description}
          </Text>
        ) : null}
      </Stack>
    );
  };
  const rows = (tasks: Task[], label: string, id?: string) =>
    tasks.length ? (
      <Stack as="ul" gap={1} aria-label={label} id={id}>
        {tasks.map(row)}
      </Stack>
    ) : null;

  const stageBlock = (stage: TaskStage) => {
    const tasks = itemsOf(ordered, stage.id).filter((task) => !task.done_at);
    if (!editable && tasks.length === 0) return null;
    const open = !folded.has(stage.id);
    const listId = drag.listId(stage.id);
    // It stays in the page while it is folded, so the heading can fold it softly.
    const panelId = `${listId}-panel`;
    const rename: StageHeadingRenameProps =
      renaming === stage.id
        ? {
            renaming: true as const,
            renameField: {
              label: t('stage.renameNamed', { stage: stage.title }),
              placeholder: t('stage.placeholder'),
              helper: t('stage.renameHelp'),
              saveLabel: t('save'),
              cancelLabel: t('cancel'),
              tooShortMessage: t('stage.required'),
              counterLabel: (length: number, max: number) => t('counter', { length, max }),
            },
            onRename: (title: string) => {
              setRenaming(undefined);
              void run(actions.renameStage.mutateAsync({ id: stage.id, title }));
            },
            onRenameCancel: () => setRenaming(undefined),
          }
        : {};
    const menu: StageHeadingActionsProps = organizes
      ? {
          actionsLabel: t('row.actions', { task: stage.title }),
          actions: [
            {
              value: 'rename',
              label: t('stage.rename'),
              onSelect: () => setRenaming(stage.id),
            },
            ...step('up', moveStage(ordered, stage.id, 'up')),
            ...step('down', moveStage(ordered, stage.id, 'down')),
            {
              value: 'delete',
              label: t('stage.delete'),
              tone: 'danger',
              onSelect: () =>
                void run(
                  actions.deleteStage.mutateAsync(stage.id).then(() => toast(t('stage.deleted'))),
                ),
            },
          ],
        }
      : {};
    const move: { move?: StageHeadingMove } = organizes
      ? {
          move: {
            label: t('row.move', { task: stage.title }),
            instructions: t('moveInstructions'),
            onMove: (direction: Direction) => reorder(moveStage(ordered, stage.id, direction)),
            onPointerDown: drag.start('stage', stage.id),
          },
        }
      : {};
    return (
      <Stack as="section" gap={2} key={stage.id} id={drag.stageId(stage.id)}>
        <StageHeading
          title={stage.title}
          level={headingLevel}
          locale={locale}
          count={tasks.length}
          countLabel={(n) => t('stage.pending', { count: tasks.length, n })}
          controls={panelId}
          expanded={open}
          onExpandedChange={(next) =>
            setFolded((current) => {
              const copy = new Set(current);
              if (next) copy.delete(stage.id);
              else copy.add(stage.id);
              return copy;
            })
          }
          {...menu}
          {...move}
          {...edit}
          {...rename}
        />
        <Stack id={panelId} hidden={!open}>
          {rows(tasks, t('stage.tasks', { stage: stage.title }), listId) ?? (
            <Text tone="subtle" id={listId}>
              {t('stage.empty')}
            </Text>
          )}
        </Stack>
      </Stack>
    );
  };

  const sections = drag.stages.map(stageBlock).filter((section) => section !== null);

  return (
    <Stack gap={4}>
      {!editable ? (
        <Stack gap={3}>
          <Text tone="muted">{t('closed')}</Text>
          {pending.length > 0 && targets.length > 0 ? (
            <Stack direction="horizontal" justify="end">
              <Button
                type="button"
                variant="secondary"
                icon={ArrowRight}
                {...blockedBy(offline)}
                onClick={() => setMoving(true)}
              >
                {t('move.open')}
              </Button>
            </Stack>
          ) : null}
        </Stack>
      ) : null}
      {list.tasks.length === 0 && list.stages.length === 0 ? (
        <EmptyState
          size="card"
          headingLevel={headingLevel}
          illustration="empty-today"
          title={t('empty.title')}
          action={null}
        >
          {organizes ? t('empty.body') : t('empty.closed')}
        </EmptyState>
      ) : null}
      {editable && list.tasks.length > 0 && pending.length === 0 ? (
        <Text tone="muted">{t('allDone')}</Text>
      ) : null}
      {rows(
        itemsOf(ordered, null).filter((task) => !task.done_at),
        t('loose'),
        drag.listId(null),
      )}
      {sections.length > 0 ? (
        <Stack gap={5} columns={sections.length > 1 ? 2 : 1}>
          {sections}
        </Stack>
      ) : null}
      {done.length ? (
        <Stack as="section" gap={2}>
          <StageHeading
            title={t('done.title')}
            level={headingLevel}
            locale={locale}
            count={done.length}
            countLabel={(n) => t('done.count', { count: done.length, n })}
            controls={`${ids}-done`}
            expanded={doneOpen}
            onExpandedChange={setDoneOpen}
          />
          {doneOpen ? rows(done, t('done.title'), `${ids}-done`) : null}
        </Stack>
      ) : null}
      {changing ? (
        <TaskDialog
          owner={owner}
          list={list}
          task={changing}
          today={today}
          explain={explain}
          onClose={() => setChanging(undefined)}
        />
      ) : null}
      {moving ? (
        <MoveTasksDialog
          pending={pending}
          targets={targets}
          explain={explain}
          onClose={() => setMoving(false)}
        />
      ) : null}
    </Stack>
  );
}
