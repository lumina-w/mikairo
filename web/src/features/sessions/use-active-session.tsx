import {
  type BacklogPickerSheetNewItemProps,
  Banner,
  Button,
  FocusTimer,
  type FocusTimerSize,
  PlanItemRow,
  ProgressBar,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { ListPlus, RefreshCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useBacklog, useBacklogActions } from '@/features/habits/habit-plan/use-backlog';
import { useSyncCalendar } from '@/features/integrations/use-calendar';
import { PlanPicker } from '@/features/sessions/plan-picker';
import {
  addToPlan,
  movedMark,
  movePlanRow,
  PLAN_LIMIT,
  planOf,
  removePlanRow,
  tickPlanRow,
} from '@/features/sessions/session-plan';
import { useSessionStore } from '@/features/sessions/session-store';
import { useRunningSession } from '@/features/sessions/use-running-session';
import { durationWords } from '@/features/stopwatch/duration-words';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { db } from '@/shared/offline/db';

/** The warning before the block ends, so the person can extend it in the calendar (step 5). */
const BLOCK_WARNING_MS = 5 * 60_000;

export interface ActiveSessionView {
  /** The block is about to end. */
  notices: ReactNode;
  timer: ReactNode;
  plan: ReactNode;
  /** The sheet of the plan, to place outside any dialog. */
  overlays: ReactNode;
  /** The sheet is open; a dialog steps aside meanwhile, since sheets go under dialogs. */
  covered: boolean;
}

/**
 * The running session (flow 16): the timer from timestamps (R16) and its plan, ticked as the work
 * gets done, with items added from the backlog or, online, written new (R27, R30). Null while none
 * runs. Its own page and the dialog of Today draw the same parts.
 */
export function useActiveSession({
  size,
  onFinished,
}: {
  size: FocusTimerSize;
  /** Runs once the person ends the session. */
  onFinished?: ((sessionId: string) => void) | undefined;
}): ActiveSessionView | null {
  const { t, i18n } = useTranslation(['sessions', 'common', 'habitDetail']);
  const { t: words } = useTranslation('stopwatch');
  const online = useOnline();
  const active = useSessionStore((store) => store.active);
  const { pause, resume, skipBreak, end } = useSessionStore();
  const { state, blockLeftMs } = useRunningSession();
  const habitId = active?.habitId ?? '';
  const sessionId = active?.id ?? '';
  const rows = planOf(
    useLiveQuery(
      () => db.session_plan_items.where('session').equals(sessionId).toArray(),
      [sessionId],
    ),
  );
  const backlog = useBacklog(habitId, online);
  const actions = useBacklogActions(habitId);
  const syncCalendar = useSyncCalendar();
  const [picking, setPicking] = useState(false);
  const [newItemError, setNewItemError] = useState<string>();

  if (!active || !state) return null;

  const locale = i18n.language;
  const done = rows.filter((row) => row.done).length;
  const planned = rows.map((row) => row.item);
  const remaining = Math.ceil(state.remainingSec);
  const phase = state.phase === 'break' ? 'break' : 'focus';

  const onFinish = async () => {
    const result = await end();
    if (result) onFinished?.(result.id);
  };

  // A new item needs the network (R30): it is written into the backlog, then joins this plan.
  const createItem = (title: string) =>
    void actions.addItem.mutateAsync({ title, stage: null }).then(
      async (next) => {
        const created = next.items.find(
          (item) => item.title === title && !planned.includes(item.id) && !item.done_at,
        );
        if (created) await addToPlan(sessionId, [{ item: created.id, title, moved: false }]);
        setNewItemError(undefined);
        setPicking(false);
      },
      (error: unknown) =>
        setNewItemError(
          isApiError(error) && error.code === 'backlog_limit_reached'
            ? t('habitDetail:plan.limit', { limit: error.limit })
            : describeError(error),
        ),
    );

  const newItemField = {
    label: t('plan.newItem'),
    placeholder: t('plan.newItemPlaceholder'),
    helper: t('plan.newItemHelper'),
    tooShortMessage: t('plan.titleRequired'),
    counterLabel: (length: number, max: number) => t('plan.counter', { length, max }),
    error: newItemError,
  };

  const newItem: BacklogPickerSheetNewItemProps = online
    ? { newItemField, onCreateItem: createItem }
    : {
        newItemField,
        onCreateItem: createItem,
        newItemDisabled: true,
        newItemDisabledReason: t('plan.newItemOffline'),
      };

  return {
    notices: (
      <>
        {blockLeftMs !== null && blockLeftMs <= BLOCK_WARNING_MS ? (
          <Banner
            tone="warning"
            title={t('run.blockEndingTitle')}
            dismissLabel={t('list.dismiss')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                {...blockedBy(
                  !online
                    ? t('common:onlineOnly')
                    : syncCalendar.isPending
                      ? t('run.syncing')
                      : undefined,
                )}
                onClick={() =>
                  syncCalendar.mutate(undefined, {
                    onSuccess: () => toast(t('run.syncQueued'), { tone: 'info' }),
                  })
                }
              >
                {t('run.syncCalendar')}
              </Button>
            }
          >
            {t('run.blockEnding', {
              count: Math.ceil(blockLeftMs / 60_000),
              minutes: Math.ceil(blockLeftMs / 60_000),
            })}
          </Banner>
        ) : null}
        {syncCalendar.isError ? (
          <Banner
            tone="error"
            title={t('run.syncFailedTitle')}
            dismissLabel={t('list.dismiss')}
            action={null}
          >
            {describeError(syncCalendar.error)}
          </Banner>
        ) : null}
      </>
    ),
    timer: (
      <FocusTimer
        size={size}
        locale={locale}
        phase={phase}
        phaseLabel={phase === 'break' ? t('run.break') : t('run.focus')}
        paused={state.paused}
        pausedLabel={t('run.paused')}
        remaining={remaining}
        remainingLabel={t('run.remaining', { time: durationWords(remaining, words) })}
        phaseLength={Math.max(1, Math.round(state.phaseLengthSec))}
        cycles={state.cycles}
        cyclesCompleted={state.cyclesCompleted}
        cycleLabel={t('run.cycle', { cycle: state.cycle, total: state.cycles })}
        pauseLabel={t('run.pause')}
        resumeLabel={t('run.resume')}
        skipBreakLabel={t('run.skipBreak')}
        finishLabel={t('run.finish')}
        onPause={() => void pause()}
        onResume={() => void resume()}
        onSkipBreak={() => void skipBreak()}
        onFinish={() => void onFinish()}
      />
    ),
    plan: (
      <Stack as="section" gap={3} aria-labelledby="run-plan">
        <Text as="h2" variant="heading3" id="run-plan">
          {t('setup.plan')}
        </Text>
        {rows.length ? (
          <>
            <ProgressBar
              label={t('run.planProgress')}
              value={done}
              max={rows.length}
              valueText={t('run.planDone', { done, planned: rows.length })}
              tone="success"
            />
            <Stack as="ul" gap={1} aria-label={t('setup.plan')}>
              {rows.map((row, index) => (
                <PlanItemRow
                  key={row.id}
                  as="li"
                  divider={index > 0}
                  title={row.title}
                  done={row.done}
                  onDoneChange={(next) => void tickPlanRow(row, next)}
                  {...movedMark(row.moved, t('plan.moved'))}
                  move={{
                    label: t('plan.moveItem', { item: row.title }),
                    instructions: t('plan.moveInstructions'),
                    onMove: (direction) => void movePlanRow(rows, row.id, direction),
                  }}
                  remove={{
                    label: t('plan.remove', { item: row.title }),
                    onRemove: () => void removePlanRow(row),
                  }}
                />
              ))}
            </Stack>
          </>
        ) : (
          <Text tone="muted">{t('run.noPlan')}</Text>
        )}
        <Stack direction="horizontal">
          <Button
            type="button"
            variant="secondary"
            icon={ListPlus}
            {...(rows.length >= PLAN_LIMIT
              ? blockedBy(t('plan.limit', { limit: PLAN_LIMIT }))
              : {})}
            onClick={() => setPicking(true)}
          >
            {t('plan.addFromBacklog')}
          </Button>
        </Stack>
      </Stack>
    ),
    covered: picking,
    overlays: (
      <PlanPicker
        open={picking}
        habitTitle={active.habitTitle}
        backlog={backlog.data}
        planned={planned}
        newItem={newItem}
        onClose={() => setPicking(false)}
        onAdd={(entries) => {
          void addToPlan(sessionId, entries);
          setPicking(false);
        }}
      />
    ),
  };
}
