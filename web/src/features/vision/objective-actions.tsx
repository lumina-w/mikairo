import { Button, ConfirmDialog, IconButton, Menu, type MenuItem, toast } from '@mikairo/ui';
import { CircleSlash, Ellipsis, PiggyBank, Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { PlanDialog } from '@/features/savings/plan-dialog';
import { MAX_PLANS } from '@/features/savings/plan-draft';
import { type SavingsClock, useSavings } from '@/features/savings/use-savings';
import { AchieveDialog, DropDialog } from '@/features/vision/closing-dialogs';
import { isOpen } from '@/features/vision/objective-status';
import { type Objective, useDeleteObjective, useMoveObjective } from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * Whether its menu offers a savings plan: money to gather, while there is time. The first plan of
 * something to buy is offered in what it has so far.
 */
const takesSavings = (objective: Objective, today: LocalDate) =>
  (objective.type !== 'material' || objective.savings_plans > 0) &&
  objective.unit === 'money' &&
  objective.direction !== 'down' &&
  !objective.habit &&
  isOpen(objective.status) &&
  today <= objective.deadline;

/** Brings back an objective that was achieved or dropped: the main action of its page then. */
export function ReopenButton({ objective, online }: { objective: Objective; online: boolean }) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const move = useMoveObjective();
  return (
    <Button
      type="button"
      icon={RotateCcw}
      {...blockedBy(!online ? t('offlineReason') : move.isPending ? t('saving') : undefined)}
      onClick={() =>
        move.mutate(
          { id: objective.id, move: 'reopen' },
          {
            onSuccess: () => toast(t('closing.done.reopen'), { tone: 'success' }),
            onError: (error) => toast(explain(error)),
          },
        )
      }
    >
      {t('closing.reopen')}
    </Button>
  );
}

/**
 * The three dots of an objective, first in the title line of its page: saving for it, achieving,
 * dropping or deleting it (flow 21, step 10).
 */
export function ObjectiveActions({
  objective,
  clock,
  online,
}: {
  objective: Objective;
  clock: SavingsClock;
  online: boolean;
}) {
  const { t } = useTranslation(['vision', 'savings']);
  const navigate = useNavigate();
  const explain = useVisionError();
  const text = useVisionText();
  const move = useMoveObjective();
  const remove = useDeleteObjective();
  const [asking, setAsking] = useState<'achieve' | 'delete' | 'drop' | 'save'>();
  const offline = blockedBy(online ? undefined : t('offlineReason'));
  const go = (to: 'achieve') =>
    move.mutate(
      { id: objective.id, move: to },
      {
        onSuccess: () => toast(t(`closing.done.${to}`), { tone: 'success' }),
        onError: (error) => toast(explain(error)),
        onSettled: () => setAsking(undefined),
      },
    );
  const open = isOpen(objective.status);
  const saves = objective.savings_plans > 0;
  const savings = useSavings(objective.id, clock, online, saves);
  const full = objective.savings_plans >= MAX_PLANS ? t('savings:limit') : undefined;
  const items: MenuItem[] = [
    ...(takesSavings(objective, clock.today)
      ? [
          {
            value: 'save',
            label: t(saves ? 'savings:another' : 'savings:create'),
            icon: saves ? Plus : PiggyBank,
            ...blockedBy(online ? full : t('offlineReason')),
            onSelect: () => setAsking('save'),
          },
        ]
      : []),
    ...(open
      ? [
          {
            value: 'achieve',
            label: t('closing.achieve'),
            icon: Trophy,
            ...blockedBy(online ? text.notMet(objective) : t('offlineReason')),
            // What its measure already proves is not asked.
            onSelect: () => (objective.target === null ? setAsking('achieve') : go('achieve')),
          },
          {
            value: 'drop',
            label: t('closing.drop'),
            icon: CircleSlash,
            ...offline,
            onSelect: () => setAsking('drop'),
          },
        ]
      : []),
    {
      value: 'delete',
      label: t('delete'),
      icon: Trash2,
      tone: 'danger',
      ...offline,
      onSelect: () => setAsking('delete'),
    },
  ];
  return (
    <>
      <Menu
        label={t('detail.more')}
        items={items}
        trigger={
          <IconButton
            type="button"
            variant="secondary"
            icon={Ellipsis}
            aria-label={t('detail.more')}
          />
        }
      />
      {asking === 'save' ? (
        <PlanDialog
          objective={objective}
          list={savings.data}
          today={clock.today}
          onClose={() => setAsking(undefined)}
        />
      ) : null}
      <AchieveDialog
        open={asking === 'achieve'}
        verification={objective.verification}
        loading={move.isPending}
        onCancel={() => setAsking(undefined)}
        onConfirm={() => go('achieve')}
      />
      {asking === 'drop' ? (
        <DropDialog objective={objective} onClose={() => setAsking(undefined)} />
      ) : null}
      <ConfirmDialog
        open={asking === 'delete'}
        tone="destructive"
        icon={Trash2}
        title={t('closing.deleteTitle')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('delete')}
        confirmIcon={Trash2}
        loading={remove.isPending}
        loadingReason={t('deleting')}
        onCancel={() => setAsking(undefined)}
        onConfirm={() =>
          remove.mutate(objective.id, {
            onSuccess: () => {
              toast(t('closing.deleted'));
              void navigate(`/vision?year=${objective.year}`, { replace: true });
            },
            onError: (error) => {
              setAsking(undefined);
              toast(explain(error));
            },
          })
        }
      >
        {t('closing.deleteBody')}
      </ConfirmDialog>
    </>
  );
}
