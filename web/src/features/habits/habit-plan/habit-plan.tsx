import {
  BacklogItemRow,
  type BacklogItemRowActionsProps,
  type BacklogItemRowDoneAtProps,
  type BacklogItemRowEditProps,
  type BacklogItemRowRenameProps,
  ConfirmDialog,
  EmptyState,
  InlineTextField,
  type MenuItem,
  Stack,
  StageHeading,
  type StageHeadingActionsProps,
  type StageHeadingDisabledProps,
  type StageHeadingMove,
  type StageHeadingRenameProps,
  Text,
  toast,
} from '@mikairo/ui';
import { Trash2 } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import {
  type BacklogItem,
  type BacklogStage,
  type Direction,
  itemsOf,
  moveItem,
  moveStage,
} from '@/features/habits/habit-plan/backlog-order';
import { useBacklog, useBacklogActions } from '@/features/habits/habit-plan/use-backlog';
import { useDragOrder } from '@/features/habits/habit-plan/use-drag-order';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { db } from '@/shared/offline/db';

/** What the drag holds until the backlog arrives. */
const NO_BACKLOG: { stages: BacklogStage[]; items: BacklogItem[] } = { stages: [], items: [] };

type Editing = { kind: 'item' | 'stage'; id: string } | null;

/** Why the backlog cannot change: offline (R30) or an archived habit (read only). */
export type PlanBlock = { kind: 'offline' | 'archived'; reason: string } | null;

/**
 * The Plan tab of a calendar habit (flow 15): its backlog of pending items, loose and by stage,
 * built and ordered here, with the done items folded away at the end.
 */
export function HabitPlan({
  habitId,
  online,
  block,
  history,
}: {
  habitId: string;
  online: boolean;
  block: PlanBlock;
  /** The habit's past session plans, shown below the backlog (flow 16). */
  history?: ReactNode;
}) {
  const { t, i18n } = useTranslation('habitDetail');
  const backlog = useBacklog(habitId, online);
  const actions = useBacklogActions(habitId);
  const [editing, setEditing] = useState<Editing>(null);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [doneOpen, setDoneOpen] = useState(false);
  const [addError, setAddError] = useState<string>();
  const [stageError, setStageError] = useState<string>();
  const [deleting, setDeleting] = useState<BacklogItem | null>(null);
  const ids = useId();
  const locale = i18n.language;

  const fail = (error: unknown) => {
    if (isApiError(error) && error.code === 'backlog_limit_reached')
      return t('plan.limit', { limit: error.limit });
    if (isApiError(error) && error.code === 'habit_archived') return t('plan.archived');
    return describeError(error);
  };
  const run = <T,>(promise: Promise<T>) => promise.catch((error: unknown) => toast(fail(error)));
  const reorder = (order: ReturnType<typeof moveItem>) => {
    if (order) void run(actions.reorder.mutateAsync(order));
  };

  const drag = useDragOrder(backlog.data ?? NO_BACKLOG, ids, (order) =>
    run(actions.reorder.mutateAsync(order)),
  );
  if (!backlog.data) return history ?? null;
  const data = drag.list;

  const offline = block?.kind === 'offline' ? block : null;
  const readOnly = block?.kind === 'archived' ? block : null;
  const edit: StageHeadingDisabledProps = offline
    ? { disabled: true as const, disabledReason: offline.reason }
    : {};
  const rowEdit: BacklogItemRowEditProps = readOnly
    ? { readOnly: true as const, readOnlyReason: readOnly.reason }
    : offline
      ? { disabled: true as const, disabledReason: offline.reason }
      : {};
  const { stages } = drag;
  const done = data.items
    .filter((item) => item.done_at)
    .sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));

  const askDelete = async (item: BacklogItem) => {
    const planned = await db.session_plan_items.where('item').equals(item.id).count();
    if (planned > 0) setDeleting(item);
    else void run(actions.deleteItem.mutateAsync(item.id).then(() => toast(t('plan.itemDeleted'))));
  };

  const itemActions = (item: BacklogItem): MenuItem[] => {
    const can = (direction: Direction) => moveItem(data, item.id, direction) !== null;
    const moves: MenuItem[] = item.done_at
      ? []
      : [
          ...stages
            .filter((stage) => stage.id !== item.stage)
            .map((stage) => ({
              value: `stage-${stage.id}`,
              label: t('plan.moveToStage', { stage: stage.title }),
              onSelect: () =>
                void run(actions.updateItem.mutateAsync({ id: item.id, stage: stage.id })),
            })),
          ...(item.stage
            ? [
                {
                  value: 'unstage',
                  label: t('plan.unstage'),
                  onSelect: () =>
                    void run(actions.updateItem.mutateAsync({ id: item.id, stage: null })),
                },
              ]
            : []),
          ...(can('up')
            ? [
                {
                  value: 'up',
                  label: t('plan.moveUp'),
                  onSelect: () => reorder(moveItem(data, item.id, 'up')),
                },
              ]
            : []),
          ...(can('down')
            ? [
                {
                  value: 'down',
                  label: t('plan.moveDown'),
                  onSelect: () => reorder(moveItem(data, item.id, 'down')),
                },
              ]
            : []),
        ];
    return [
      {
        value: 'rename',
        label: t('plan.rename'),
        onSelect: () => setEditing({ kind: 'item', id: item.id }),
      },
      ...moves,
      {
        value: 'delete',
        label: t('plan.delete'),
        tone: 'danger',
        onSelect: () => void askDelete(item),
      },
    ];
  };

  const itemRow = (item: BacklogItem) => {
    const renaming = editing?.kind === 'item' && editing.id === item.id;
    const doneAt: BacklogItemRowDoneAtProps = item.done_at
      ? { doneAt: item.done_at, doneAtLabel: (day: string) => t('plan.doneOn', { day }) }
      : {};
    const menu: BacklogItemRowActionsProps = readOnly
      ? {}
      : { actions: itemActions(item), actionsLabel: t('plan.itemActions', { item: item.title }) };
    const move =
      !item.done_at && !readOnly
        ? {
            move: {
              label: t('plan.moveItem', { item: item.title }),
              instructions: t('plan.moveInstructions'),
              onMove: (direction: Direction) => reorder(moveItem(data, item.id, direction)),
              onPointerDown: drag.start('item', item.id),
            },
          }
        : {};
    const rename: BacklogItemRowRenameProps = renaming
      ? {
          renaming: true as const,
          renameField: {
            label: t('plan.renameItem', { item: item.title }),
            placeholder: t('plan.itemPlaceholder'),
            helper: t('plan.renameHelper'),
            saveLabel: t('plan.save'),
            cancelLabel: t('plan.cancel'),
            tooShortMessage: t('plan.titleRequired'),
            counterLabel: (length: number, max: number) => t('plan.counter', { length, max }),
          },
          onRename: (title: string) => {
            setEditing(null);
            void run(actions.updateItem.mutateAsync({ id: item.id, title }));
          },
          onRenameCancel: () => setEditing(null),
        }
      : {};
    return (
      <BacklogItemRow
        key={item.id}
        as="li"
        title={item.title}
        locale={locale}
        done={Boolean(item.done_at)}
        onDoneChange={(next) =>
          void run(actions.updateItem.mutateAsync({ id: item.id, done: next }))
        }
        {...doneAt}
        {...rowEdit}
        {...menu}
        {...move}
        {...rename}
      />
    );
  };

  const list = (items: BacklogItem[], label: string, id?: string) =>
    items.length ? (
      <Stack as="ul" gap={1} aria-label={label} id={id}>
        {items.map(itemRow)}
      </Stack>
    ) : null;

  const stageActions = (stage: BacklogStage): MenuItem[] => [
    {
      value: 'rename',
      label: t('plan.rename'),
      onSelect: () => setEditing({ kind: 'stage', id: stage.id }),
    },
    ...(moveStage(data, stage.id, 'up')
      ? [
          {
            value: 'up',
            label: t('plan.moveUp'),
            onSelect: () => reorder(moveStage(data, stage.id, 'up')),
          },
        ]
      : []),
    ...(moveStage(data, stage.id, 'down')
      ? [
          {
            value: 'down',
            label: t('plan.moveDown'),
            onSelect: () => reorder(moveStage(data, stage.id, 'down')),
          },
        ]
      : []),
    {
      value: 'delete',
      label: t('plan.deleteStage'),
      tone: 'danger',
      onSelect: () =>
        void run(
          actions.deleteStage.mutateAsync(stage.id).then(() => toast(t('plan.stageDeleted'))),
        ),
    },
  ];

  const stageBlock = (stage: BacklogStage) => {
    const items = itemsOf(data, stage.id).filter((item) => !item.done_at);
    const open = !folded.has(stage.id);
    const listId = drag.listId(stage.id);
    // It stays in the page while it is folded, so the heading can fold it softly.
    const panelId = `${listId}-panel`;
    const renaming = editing?.kind === 'stage' && editing.id === stage.id;
    const rename: StageHeadingRenameProps = renaming
      ? {
          renaming: true as const,
          renameField: {
            label: t('plan.renameStage', { stage: stage.title }),
            placeholder: t('plan.stagePlaceholder'),
            helper: t('plan.renameHelper'),
            saveLabel: t('plan.save'),
            cancelLabel: t('plan.cancel'),
            tooShortMessage: t('plan.titleRequired'),
            counterLabel: (length: number, max: number) => t('plan.counter', { length, max }),
          },
          onRename: (title: string) => {
            setEditing(null);
            void run(actions.renameStage.mutateAsync({ id: stage.id, title }));
          },
          onRenameCancel: () => setEditing(null),
        }
      : {};
    const stageMenu: StageHeadingActionsProps = readOnly
      ? {}
      : {
          actions: stageActions(stage),
          actionsLabel: t('plan.stageActions', { stage: stage.title }),
        };
    const stageMove: { move?: StageHeadingMove } = readOnly
      ? {}
      : {
          move: {
            label: t('plan.moveStage', { stage: stage.title }),
            instructions: t('plan.moveInstructions'),
            onMove: (direction: Direction) => reorder(moveStage(data, stage.id, direction)),
            onPointerDown: drag.start('stage', stage.id),
          },
        };
    return (
      <Stack as="section" gap={2} key={stage.id} id={drag.stageId(stage.id)}>
        <StageHeading
          title={stage.title}
          locale={locale}
          count={items.length}
          countLabel={(n) => t('plan.pendingCount', { count: items.length, n })}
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
          {...stageMenu}
          {...stageMove}
          {...edit}
          {...rename}
        />
        <Stack id={panelId} hidden={!open}>
          {list(items, t('plan.stageItems', { stage: stage.title }), listId) ?? (
            <Text tone="subtle" id={listId}>
              {t('plan.stageEmpty')}
            </Text>
          )}
        </Stack>
      </Stack>
    );
  };

  const addField = readOnly ? null : (
    <InlineTextField
      label={t('plan.newItem')}
      placeholder={t('plan.itemPlaceholder')}
      helper={t('plan.addHelper')}
      maxLength={120}
      locale={locale}
      tooShortMessage={t('plan.titleRequired')}
      counterLabel={(length, max) => t('plan.counter', { length, max })}
      error={addError}
      {...edit}
      onValueChange={() => setAddError(undefined)}
      onSubmit={(title) =>
        void actions.addItem
          .mutateAsync({ title, stage: null })
          .catch((error: unknown) => setAddError(fail(error)))
      }
    />
  );

  const stageField = readOnly ? null : (
    <InlineTextField
      label={t('plan.newStage')}
      placeholder={t('plan.stagePlaceholder')}
      helper={t('plan.addHelper')}
      maxLength={80}
      locale={locale}
      tooShortMessage={t('plan.titleRequired')}
      counterLabel={(length, max) => t('plan.counter', { length, max })}
      error={stageError}
      {...edit}
      onValueChange={() => setStageError(undefined)}
      onSubmit={(title) =>
        void actions.addStage
          .mutateAsync(title)
          .catch((error: unknown) => setStageError(fail(error)))
      }
    />
  );

  const empty = !data.items.length && !stages.length;

  return (
    <Stack gap={4}>
      {empty ? (
        <EmptyState
          size="card"
          headingLevel={3}
          illustration="empty-today"
          title={t('plan.emptyTitle')}
          action={null}
        >
          {readOnly ? t('plan.emptyArchived') : t('plan.emptyBody')}
        </EmptyState>
      ) : null}
      {addField}
      {list(
        itemsOf(data, null).filter((item) => !item.done_at),
        t('plan.looseItems'),
        drag.listId(null),
      )}
      {stages.map(stageBlock)}
      {stageField}
      {done.length ? (
        <Stack as="section" gap={2}>
          <StageHeading
            title={t('plan.done')}
            locale={locale}
            count={done.length}
            countLabel={(n) => t('plan.doneCount', { count: done.length, n })}
            controls={`${ids}-done`}
            expanded={doneOpen}
            onExpandedChange={setDoneOpen}
          />
          {doneOpen ? list(done, t('plan.done'), `${ids}-done`) : null}
        </Stack>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        icon={Trash2}
        tone="destructive"
        title={t('plan.deleteTitle', { item: deleting?.title ?? '' })}
        confirmIcon={Trash2}
        confirmLabel={t('plan.delete')}
        cancelLabel={t('plan.cancel')}
        closeLabel={t('plan.close')}
        {...busy(actions.deleteItem.isPending, t('plan.deleting'))}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void actions.deleteItem.mutateAsync(deleting.id).then(
            () => {
              setDeleting(null);
              toast(t('plan.itemDeleted'));
            },
            (error: unknown) => toast(fail(error)),
          );
        }}
      >
        {t('plan.deleteBody')}
      </ConfirmDialog>
      {history}
    </Stack>
  );
}
