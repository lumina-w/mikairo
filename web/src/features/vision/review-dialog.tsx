import {
  Banner,
  Button,
  Dialog,
  type DialogAction,
  type DialogActions,
  EmptyState,
  HabitCardSkeleton,
  SkeletonRegion,
  Stack,
  StepProgress,
  toast,
} from '@mikairo/ui';
import {
  ArrowRight,
  BookOpenCheck,
  CircleCheck,
  Pencil,
  RefreshCw,
  SkipForward,
} from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { useMoveTasks } from '@/features/tasks/use-tasks';
import {
  isDraftDirty,
  type ReviewDraft,
  reviewDraftOf,
  waysOf,
} from '@/features/vision/review-draft';
import { reviewAddress } from '@/features/vision/review-address';
import { ReviewDecision, ReviewHow, ReviewTasks } from '@/features/vision/review-step';
import { ReviewSummary } from '@/features/vision/review-summary';
import { useDecide, useReview } from '@/features/vision/use-review';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOpenForm, useShowInForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn, weekRuleOf } from '@/shared/lib/dates';

/**
 * `/vision/review/:year/:quarter` (flow 25): the quarterly review, a window over the current
 * screen. A summary, then one objective at a time (`?objective=`), the ones that did not reach
 * their checkpoint first. Adjusting and moving the pending tasks are other views of the same
 * window. Each decision is saved on its own; once its time is over, or without a connection, it can
 * only be read.
 */
export function ReviewDialog({ path, params, onClose, onDirtyChange }: FormDialogProps) {
  const { t } = useTranslation(['vision', 'goals', 'tasks']);
  const me = useMe();
  const online = useOnline();
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const show = useShowInForm();
  const explain = useVisionError();
  const text = useVisionText();
  const valid = /^\d{4}$/.test(path.year ?? '') && /^[1-4]$/.test(path.quarter ?? '');
  const year = valid ? Number(path.year) : 0;
  const quarter = valid ? Number(path.quarter) : 1;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const review = useReview(
    year,
    quarter,
    today,
    weekRuleOf(me.data),
    online && valid && Boolean(me.data),
  );
  const decide = useDecide(quarter);
  const move = useMoveTasks();

  const asked = params.get('objective');
  // What is being decided, kept while its objective is on screen.
  const [kept, setKept] = useState<{ id: string; draft: ReviewDraft }>();
  if (kept && kept.id !== asked) setKept(undefined);

  const { data, error } = review;
  const items = data?.objectives ?? [];
  const position = items.findIndex(({ objective }) => objective.id === asked);
  const found = items[position];
  const item = data?.editable && online ? found : undefined;
  const draft = kept?.draft ?? (found && reviewDraftOf(found));
  const dirty = Boolean(found && kept && isDraftDirty(kept.draft, found));
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  // Another view changes what is under the focus, so it moves to the new one.
  const viewId = useId();
  const view = `${asked ?? ''}/${kept?.draft.view ?? 'decide'}`;
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    document.getElementById(viewId)?.focus();
  }, [view, viewId]);

  const change = (patch: Partial<ReviewDraft>) => {
    if (!item || !draft) return;
    setKept({ id: item.objective.id, draft: { ...draft, ...patch } });
  };
  const open = (id: string | undefined) => {
    decide.reset();
    move.reset();
    show(reviewAddress(year, quarter, id));
  };
  /** Changes the view of the objective, without the error of the one before. */
  const turn = (next: ReviewDraft['view']) => {
    decide.reset();
    move.reset();
    change({ view: next });
  };

  let label = t('review.title');
  let actions: DialogActions | undefined;
  let body: ReactNode;
  if (item && draft && data) {
    const { objective, decision: saved } = item;
    const adjusting = draft.decision === 'adjust';
    const editing = adjusting && draft.how === 'edit';
    const save = () => {
      const { decision, how, note, target } = draft;
      if (!decision) return;
      // The next objective without a decision after this one, going round once.
      const next = [...items.slice(position + 1), ...items.slice(0, position)].find(
        (row) => !row.decision,
      );
      decide.mutate(
        {
          id: objective.id,
          body: {
            decision,
            note: note.trim() || null,
            missing: adjusting && how && how !== 'edit' ? how : null,
            ...(adjusting && how === 'copy_text' ? { target_period_start: target } : {}),
          },
        },
        {
          onSuccess: () => {
            toast(t('review.saved'), { tone: 'success' });
            setKept(undefined);
            onDirtyChange(false);
            // Its form takes the place of the review, which comes back at this objective.
            if (editing) openForm(`/vision/objectives/${objective.id}/edit`);
            else open(next?.objective.id);
          },
        },
      );
    };
    const saving = (reason: string | undefined): DialogAction => ({
      variant: 'primary',
      icon: editing ? Pencil : CircleCheck,
      label: t('review.save'),
      ...(decide.isPending ? { loadingReason: t('saving') } : {}),
      ...(reason ? { disabledReason: reason } : {}),
      onSelect: save,
    });
    const back: DialogAction = {
      variant: 'ghost',
      label: t('goals:form.steps.back'),
      onSelect: () => turn('decide'),
    };
    const failure = decide.error ?? move.error;
    const props = { item, draft, onChange: change };
    let step;
    if (draft.view === 'tasks') {
      actions = [
        {
          variant: 'primary',
          icon: ArrowRight,
          label: t('tasks:move.confirm'),
          ...(move.isPending ? { loadingReason: t('saving') } : {}),
          ...(draft.tasks.length === 0 ? { disabledReason: t('tasks:move.nothing') } : {}),
          onSelect: () =>
            move.mutate(
              { checkpoint: draft.checkpoint, tasks: draft.tasks },
              {
                onSuccess: () => {
                  toast(t('tasks:move.done', { count: draft.tasks.length }), { tone: 'success' });
                  const left = item.pending_tasks.filter(({ id }) => !draft.tasks.includes(id));
                  change({ view: 'decide', tasks: left.map(({ id }) => id) });
                },
              },
            ),
        },
        back,
      ];
      step = <ReviewTasks {...props} />;
    } else if (draft.view === 'how') {
      const fits = draft.how && waysOf(data, item, today).includes(draft.how);
      actions = [
        saving(
          !fits
            ? t('review.chooseHow')
            : draft.how === 'copy_text' && !draft.target
              ? t('review.chooseQuarter')
              : undefined,
        ),
        back,
      ];
      step = <ReviewHow {...props} review={data} today={today} />;
    } else {
      actions = [
        adjusting
          ? {
              variant: 'primary',
              icon: ArrowRight,
              label: t('review.toHow'),
              onSelect: () => turn('how'),
            }
          : saving(draft.decision ? undefined : t('review.choose')),
        {
          variant: 'secondary',
          icon: SkipForward,
          label: t(saved ? 'review.next' : 'review.skip'),
          onSelect: () => open(items[position + 1]?.objective.id),
        },
        { variant: 'ghost', label: t('review.summary'), onSelect: () => open(undefined) },
      ];
      step = <ReviewDecision {...props} review={data} />;
    }
    label = t('review.step', { step: position + 1, total: items.length });
    body = (
      <>
        <StepProgress
          name={t('review.steps')}
          label={label}
          step={position + 1}
          total={items.length}
        />
        {failure ? (
          <Banner tone="error" title={t('saveFailed')} action={null}>
            {explain(failure)}
          </Banner>
        ) : null}
        {step}
      </>
    );
  } else {
    const next = data?.editable && online ? items.find((row) => !row.decision) : undefined;
    const start: DialogAction | undefined = next && {
      variant: 'primary',
      icon: ArrowRight,
      label: t(items.some((row) => row.decision) ? 'review.continue' : 'review.start'),
      onSelect: () => open(next.objective.id),
    };
    const balance: DialogAction | undefined =
      quarter === 4
        ? {
            // Without the review to go on with, it is the main action.
            variant: start ? 'secondary' : 'primary',
            icon: BookOpenCheck,
            label: t('balance.open'),
            onSelect: () => void navigate(`/vision/${year}/balance`),
          }
        : undefined;
    actions = start && balance ? [start, balance] : start ? [start] : balance && [balance];

    if (data && items.length > 0)
      body = <ReviewSummary review={data} online={online} onShow={show} />;
    else if (
      !valid ||
      data ||
      data === null ||
      (isApiError(error) && [404, 422].includes(error.status))
    )
      body = (
        <EmptyState
          headingLevel={3}
          illustration="empty-dashboard"
          title={t('review.nothing')}
          action={null}
        >
          {isApiError(error) && error.code === 'review_not_open'
            ? t('errors.review_not_open')
            : t('review.nothingBody')}
        </EmptyState>
      );
    else if (error)
      body = (
        <Banner
          tone="error"
          title={t('review.failed')}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => void review.refetch()}
            >
              {t('retry')}
            </Button>
          }
        >
          {describeError(error)}
        </Banner>
      );
    else
      body = (
        <SkeletonRegion label={t('loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      );
  }

  return (
    <Dialog
      open
      size="lg"
      title={t('review.title')}
      {...(valid
        ? {
            description: t('review.period', {
              period: text.periodName({ span: 'quarter', number: quarter }),
              year,
            }),
          }
        : {})}
      closeLabel={t('dismiss')}
      onClose={onClose}
      {...(actions ? { actions } : {})}
    >
      <Stack key={view} id={viewId} role="group" aria-label={label} tabIndex={-1} gap={5}>
        {body}
      </Stack>
    </Dialog>
  );
}
