import {
  BacklogPickerSheet,
  type BacklogPickerSheetNewItemProps,
  Banner,
  Button,
  FocusTimer,
  PageTemplate,
  PlanItemRow,
  ProgressBar,
  Stack,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { ListPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { itemsOf, stagesOf } from '@/features/habits/habit-plan/backlog-order';
import { useBacklog, useBacklogActions } from '@/features/habits/habit-plan/use-backlog';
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
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { useOnline } from '@/shared/hooks/use-online';
import { db } from '@/shared/offline/db';

/** The warning before the block ends, so the person can extend it in the calendar (step 5). */
const BLOCK_WARNING_MS = 5 * 60_000;

/**
 * `/sessions/active` (flow 16): the timer from timestamps (R16) and the session's plan, ticked as
 * the work gets done, with items added from the backlog or, online, written new (R27, R30).
 */
export function ActiveSessionPage() {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const { t: words } = useTranslation('stopwatch');
  const navigate = useNavigate();
  const online = useOnline();
  const restored = useSessionStore((store) => store.restored);
  const active = useSessionStore((store) => store.active);
  const { pause, resume, skipBreak, end } = useSessionStore();
  const { state, blockLeftMs } = useRunningSession();
  const desktop = useMediaQuery(DESKTOP_QUERY);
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
  const [picking, setPicking] = useState(false);
  const [newItemError, setNewItemError] = useState<string>();

  if (!restored) return <PageLoader />;
  if (!active || !state) return <Navigate to="/sessions" replace />;

  const locale = i18n.language;
  const done = rows.filter((row) => row.done).length;
  const planned = new Set(rows.map((row) => row.item));
  const data = backlog.data;
  const groups = data
    ? [
        { id: 'loose', title: t('setup.noStage'), stage: null },
        ...stagesOf(data).map((stage) => ({ id: stage.id, title: stage.title, stage: stage.id })),
      ]
        .map((group) => ({
          id: group.id,
          title: group.title,
          items: itemsOf(data, group.stage)
            .filter((item) => !item.done_at && !planned.has(item.id))
            .map((item) => ({ id: item.id, title: item.title })),
        }))
        .filter((group) => group.items.length)
    : [];
  const titleOf = (id: string) => data?.items.find((item) => item.id === id)?.title ?? '';
  const remaining = Math.ceil(state.remainingSec);
  const phase = state.phase === 'break' ? 'break' : 'focus';

  const onFinish = async () => {
    const result = await end();
    if (result) await navigate(`/sessions/${result.id}/summary`, { replace: true });
  };

  // A new item needs the network (R30): it is written into the backlog, then joins this plan.
  const createItem = (title: string) =>
    void actions.addItem.mutateAsync({ title, stage: null }).then(
      async (next) => {
        const created = next.items.find(
          (item) => item.title === title && !planned.has(item.id) && !item.done_at,
        );
        if (created) await addToPlan(active.id, [{ item: created.id, title, moved: false }]);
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

  return (
    <PageTemplate title={active.habitTitle} documentTitle={t('run.documentTitle')}>
      <Stack gap={6}>
        {blockLeftMs !== null && blockLeftMs <= BLOCK_WARNING_MS ? (
          <Banner
            tone="warning"
            title={t('run.blockEndingTitle')}
            dismissLabel={t('list.dismiss')}
            action={null}
          >
            {t('run.blockEnding', {
              count: Math.ceil(blockLeftMs / 60_000),
              minutes: Math.ceil(blockLeftMs / 60_000),
            })}
          </Banner>
        ) : null}
        <Stack align="center">
          <FocusTimer
            size={desktop ? 'xl' : 'lg'}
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
        </Stack>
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
      </Stack>
      <BacklogPickerSheet
        open={picking}
        title={t('plan.addFromBacklog')}
        description={active.habitTitle}
        groups={groups}
        plannedCount={rows.length}
        limit={PLAN_LIMIT}
        limitReason={t('plan.limit', { limit: PLAN_LIMIT })}
        emptyLabel={t('plan.nothingPending')}
        addLabel={(count) => t('plan.add', { count })}
        addDisabledReason={t('plan.pickOne')}
        cancelLabel={t('plan.cancel')}
        closeLabel={t('plan.close')}
        countLabel={(count, limit) => t('plan.inPlan', { count, limit })}
        locale={locale}
        {...newItem}
        onClose={() => setPicking(false)}
        onAdd={(ids) => {
          void addToPlan(
            active.id,
            ids.map((id) => ({ item: id, title: titleOf(id), moved: false })),
          );
          setPicking(false);
        }}
      />
    </PageTemplate>
  );
}
