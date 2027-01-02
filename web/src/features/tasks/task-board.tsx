import {
  Button,
  EmptyState,
  GroupedSection,
  type GroupedSectionGroup,
  type GroupedSectionRenaming,
  type MenuItem,
  Stack,
  TaskRow,
  type TaskRowActionsProps,
  type TaskRowEditProps,
  type TaskRowMove,
  Text,
  toast,
} from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import {
  type BacklogOrder,
  type Direction,
  itemsOf,
  moveItem,
  moveStage,
} from '@/features/habits/habit-plan/backlog-order';
import { TaskDetailDialog } from '@/features/tasks/task-detail-dialog';
import { MoveTasksDialog, type MoveTarget, TaskDialog } from '@/features/tasks/task-dialogs';
import { useTaskText } from '@/features/tasks/task-text';
import type { Task, TodayTask } from '@/features/tasks/task-ticks';
import { LOOSE, useTaskDrag } from '@/features/tasks/use-task-drag';
import { useTaskFilter } from '@/features/tasks/use-task-filter';
import {
  takesChanges,
  type TaskList,
  type TaskOwner,
  type TaskStage,
  useTaskActions,
  useTickTask,
} from '@/features/tasks/use-tasks';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

const DONE = 'done';
const NONE: ReadonlySet<string> = new Set();

/** What the tasks belong to, for the detail of one of them. */
export type TaskSubject = Pick<TodayTask, 'area' | 'objective' | 'owner_title'>;

/** The order that moves something one place, or `null` when it is already first or last. */
type OrderTo = (direction: Direction) => BacklogOrder | null;

/**
 * Gives the focus back once a ticked task leaves its group: to the next task, to the one before or,
 * when it was the last, to the list. Call it before the tick.
 */
function focusKeeper() {
  const row = document.activeElement?.closest('li');
  const list = row?.closest<HTMLElement>('section');
  const near = [row?.nextElementSibling, row?.previousElementSibling].map((item) =>
    item?.querySelector('input'),
  );
  return () =>
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      (near.find((item) => item?.isConnected) ?? list)?.focus();
    });
}

/**
 * The tasks of a checkpoint or a goal (flow 22), in one column like those of Today: the ones without
 * a section, then each section, which opens and closes, and the done ones folded at the end. They
 * are edited online and ticked with or without a connection; a list that is closed or has not
 * opened yet is read only, and what a closed one left pending can go to a later checkpoint.
 */
export function TaskBoard({
  owner,
  list,
  subject,
  targets,
  opensOn,
  controls,
  progress,
  today,
  timeZone,
  online,
}: {
  owner: TaskOwner;
  list: TaskList;
  subject: TaskSubject;
  /** The later checkpoints of the objective, where the pending tasks of a closed list can go. */
  targets: readonly MoveTarget[];
  /** The day the list opens, while it has not. */
  opensOn?: LocalDate | undefined;
  /** What adds to the list, where the page has no title line of its own for it. */
  controls?: ReactNode;
  /** How many are done, where nothing else on the page says it. */
  progress?: string | undefined;
  today: LocalDate;
  timeZone: string;
  online: boolean;
}) {
  const { t, i18n } = useTranslation(['tasks', 'today', 'goals', 'vision']);
  const { dateOf, explain } = useTaskText(today, timeZone);
  const actions = useTaskActions(owner);
  const tick = useTickTask();
  const [renaming, setRenaming] = useState<string>();
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set([DONE]));
  // A filter opens every group that has results; without it, what was closed is closed again.
  const [filtered, setFiltered] = useState({ on: '', closed: NONE });
  const [changing, setChanging] = useState<Task>();
  const [adding, setAdding] = useState<string>();
  const [openId, setOpenId] = useState<string>();
  const [moving, setMoving] = useState(false);
  const id = useId();

  const { editable } = list;
  const organizes = takesChanges(list, today);
  // Offline only ticking works: the handles and the menus leave, and the page says why.
  const arranges = organizes && online;
  const offline = blockedBy(online ? undefined : t('offline'));
  const pending = list.tasks.filter((task) => !task.done_at);
  const filter = useTaskFilter(list.tasks, today);

  const run = <T,>(promise: Promise<T>) => promise.catch((error: unknown) => toast(explain(error)));
  const drag = useTaskDrag(
    { stages: list.stages, items: list.tasks },
    () => document.getElementById(id),
    (order) => run(actions.reorder.mutateAsync({ stages: order.stages, tasks: order.items })),
  );
  const ordered = drag.list;

  const steps = (orderTo: OrderTo): MenuItem[] =>
    (['up', 'down'] as const).flatMap((direction) => {
      const order = orderTo(direction);
      if (!order) return [];
      return [
        {
          value: direction,
          label: t(direction === 'up' ? 'moveUp' : 'moveDown'),
          ...blockedBy(filter.held),
          onSelect: () => drag.apply(order),
        },
      ];
    });
  const moveOf = (
    kind: 'item' | 'stage',
    entry: { id: string; title: string },
    orderTo: OrderTo,
  ): TaskRowMove => ({
    label: t('row.move', { task: entry.title }),
    instructions: t('moveInstructions'),
    onMove: (direction) => {
      const order = orderTo(direction);
      if (order) drag.apply(order);
    },
    onPointerDown: drag.start(kind, entry.id),
    ...(filter.held ? { disabledReason: filter.held } : {}),
  });

  const taskMenu = (task: Task, orderTo: OrderTo): MenuItem[] => [
    { value: 'edit', label: t('row.edit'), onSelect: () => setChanging(task) },
    ...(task.done_at ? [] : steps(orderTo)),
    {
      value: 'delete',
      label: t('row.delete'),
      tone: 'danger',
      onSelect: () =>
        void run(actions.deleteTask.mutateAsync(task.id).then(() => toast(t('row.deleted')))),
    },
  ];
  const readOnly: TaskRowEditProps = editable
    ? {}
    : { readOnly: true, readOnlyReason: t(opensOn ? 'row.notOpen' : 'row.closed') };
  const row = (task: Task) => {
    const orderTo: OrderTo = (direction) => moveItem(ordered, task.id, direction);
    const menu: TaskRowActionsProps = arranges
      ? {
          actions: taskMenu(task, orderTo),
          actionsLabel: t('row.actions', { task: task.title }),
        }
      : {};
    return (
      <TaskRow
        key={task.id}
        as="li"
        title={task.title}
        onTitleClick={() => setOpenId(task.id)}
        titleHint={t('today:detail.open')}
        {...(task.description ? { description: task.description } : {})}
        datePlace="end"
        done={Boolean(task.done_at)}
        onDoneChange={(done) => void tick(task, done).then(focusKeeper())}
        {...dateOf(task, editable)}
        {...readOnly}
        {...menu}
        {...(arranges && !task.done_at ? { move: moveOf('item', task, orderTo) } : {})}
      />
    );
  };

  const renamingOf = (stage: TaskStage): GroupedSectionRenaming => ({
    field: {
      label: t('stage.renameNamed', { stage: stage.title }),
      placeholder: t('stage.placeholder'),
      helper: t('stage.renameHelp'),
      saveLabel: t('save'),
      cancelLabel: t('cancel'),
      tooShortMessage: t('stage.required'),
      counterLabel: (length, max) => t('counter', { length, max }),
    },
    onRename: (title) => {
      setRenaming(undefined);
      void run(actions.renameStage.mutateAsync({ id: stage.id, title }));
    },
    onCancel: () => setRenaming(undefined),
  });
  const stageMenu = (stage: TaskStage, orderTo: OrderTo): MenuItem[] => [
    { value: 'rename', label: t('stage.rename'), onSelect: () => setRenaming(stage.id) },
    ...steps(orderTo),
    {
      value: 'delete',
      label: t('stage.delete'),
      tone: 'danger',
      onSelect: () =>
        void run(actions.deleteStage.mutateAsync(stage.id).then(() => toast(t('stage.deleted')))),
    },
  ];
  const groupOf = (stage: TaskStage): GroupedSectionGroup => {
    const all = itemsOf(ordered, stage.id);
    const done = all.filter((task) => task.done_at).length;
    const orderTo: OrderTo = (direction) => moveStage(ordered, stage.id, direction);
    return {
      key: stage.id,
      label: stage.title,
      ...(all.length > 0
        ? {
            progress: t('today:sections.progress', { done, total: all.length }),
            complete: done === all.length,
          }
        : {}),
      ...(arranges
        ? {
            actions: stageMenu(stage, orderTo),
            actionsLabel: t('row.actions', { task: stage.title }),
            move: moveOf('stage', stage, orderTo),
          }
        : {}),
      ...(renaming === stage.id ? { renaming: renamingOf(stage) } : {}),
      // Without these, a section with no results, or with nothing pending to read, does not show.
      ...(organizes && !filter.on
        ? {
            empty: (
              <Text variant="bodySm" tone="muted">
                {t('stage.empty')}
              </Text>
            ),
            footer: (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t('stage.addTask', { stage: stage.title })}
                {...offline}
                onClick={() => setAdding(stage.id)}
              >
                {t('add')}
              </Button>
            ),
          }
        : {}),
      subgroups: [
        { key: 'tasks', items: filter.show(all.filter((task) => !task.done_at)).map(row) },
      ],
    };
  };
  const loose = filter.show(itemsOf(ordered, null).filter((task) => !task.done_at));
  const done = filter
    .show(list.tasks.filter((task) => task.done_at))
    .sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));
  const groups: GroupedSectionGroup[] = [
    { key: LOOSE, subgroups: [{ key: 'tasks', items: loose.map(row) }] },
    ...drag.stages.map(groupOf),
    {
      key: DONE,
      label: t('done.title'),
      progress: new Intl.NumberFormat(i18n.language).format(done.length),
      subgroups: [{ key: 'tasks', items: done.map(row) }],
    },
  ];
  const folded = !filter.on ? closed : filtered.on === filter.on ? filtered.closed : NONE;
  const fold = (keys: readonly string[], open: boolean) => {
    const next = new Set([...folded].filter((key) => !keys.includes(key)));
    if (!open) keys.forEach((key) => next.add(key));
    if (filter.on) setFiltered({ on: filter.on, closed: next });
    else setClosed(next);
  };

  const detail = list.tasks.find((task) => task.id === openId);
  const nothing = list.tasks.length === 0 && list.stages.length === 0;
  return (
    <Stack gap={4}>
      {!editable ? (
        <Text tone="muted">
          {opensOn
            ? t('notOpen', {
                day: formatLocalDate(opensOn, i18n.language, { day: 'numeric', month: 'long' }),
              })
            : t('closed')}
        </Text>
      ) : pending.length === 0 && list.tasks.length > 0 ? (
        <Text tone="muted">{t('allDone')}</Text>
      ) : null}
      {!editable && !opensOn && pending.length > 0 && targets.length > 0 ? (
        <Stack direction="horizontal" justify="end">
          <Button
            type="button"
            variant="secondary"
            icon={ArrowRight}
            {...offline}
            onClick={() => setMoving(true)}
          >
            {t('move.open')}
          </Button>
        </Stack>
      ) : null}
      <GroupedSection
        id={id}
        title={t('title')}
        {...(progress ? { progress } : {})}
        gap={1}
        softOrder
        groups={groups}
        openKeys={groups.map(({ key }) => key).filter((key) => !folded.has(key))}
        onOpenChange={fold}
        collapseAllLabel={t('today:sections.collapseAll')}
        expandAllLabel={t('today:sections.expandAll')}
        completeLabel={t('today:sections.complete')}
        {...filter.chips}
        action={
          filter.button || controls ? (
            <>
              {filter.button}
              {controls}
            </>
          ) : undefined
        }
        empty={
          nothing ? (
            <EmptyState
              size="card"
              headingLevel={3}
              illustration="empty-today"
              title={t('empty.title')}
              action={null}
            >
              {t(organizes ? 'empty.body' : opensOn ? 'empty.notOpen' : 'empty.closed')}
            </EmptyState>
          ) : (
            <Text tone="muted">{t('organize.empty')}</Text>
          )
        }
      />
      {filter.window}
      {detail ? (
        <TaskDetailDialog
          task={{
            ...detail,
            ...subject,
            late:
              editable && !detail.done_at && Boolean(detail.due_date && detail.due_date < today),
          }}
          inList
          today={today}
          timeZone={timeZone}
          {...(editable ? { onTick: (next: boolean) => void tick(detail, next) } : {})}
          {...(arranges ? { onEdit: () => setChanging(detail) } : {})}
          onClose={() => setOpenId(undefined)}
        />
      ) : null}
      {changing || adding ? (
        <TaskDialog
          owner={owner}
          list={list}
          task={changing}
          stage={adding}
          today={today}
          explain={explain}
          onClose={() => {
            setChanging(undefined);
            setAdding(undefined);
          }}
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
