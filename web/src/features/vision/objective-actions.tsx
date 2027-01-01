import { Button, ConfirmDialog, IconButton, Menu, type MenuItem, toast } from '@mikairo/ui';
import { CircleSlash, Ellipsis, PiggyBank, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { PlanDialog } from '@/features/savings/plan-dialog';
import { AchieveDialog, DropDialog } from '@/features/vision/closing-dialogs';
import { isOpen } from '@/features/vision/objective-status';
import {
  type Objective,
  type ObjectiveMove,
  useDeleteObjective,
  useMoveObjective,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';

/** Whether its menu offers a savings plan: money to gather, not something to buy, with no plan yet. */
const takesSavings = (objective: Objective, today: LocalDate) =>
  objective.type !== 'material' &&
  objective.unit === 'money' &&
  objective.direction !== 'down' &&
  !objective.habit &&
  objective.savings_plans === 0 &&
  isOpen(objective.status) &&
  today <= objective.deadline;

/**
 * What can be done with a whole objective, in the title line of its page: achieving, dropping,
 * bringing back or deleting it (flow 21, step 10), and saving for it when it is not a purchase.
 */
export function ObjectiveActions({
  objective,
  today,
  online,
}: {
  objective: Objective;
  today: LocalDate;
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
  const go = (to: ObjectiveMove) =>
    move.mutate(
      { id: objective.id, move: to },
      {
        onSuccess: () => toast(t(`closing.done.${to}`), { tone: 'success' }),
        onError: (error) => toast(explain(error)),
        onSettled: () => setAsking(undefined),
      },
    );
  const open = isOpen(objective.status);
  const items: MenuItem[] = [
    ...(takesSavings(objective, today)
      ? [
          {
            value: 'save',
            label: t('savings:create'),
            icon: PiggyBank,
            ...offline,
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
      {open ? null : (
        <Button
          type="button"
          icon={RotateCcw}
          {...blockedBy(!online ? t('offlineReason') : move.isPending ? t('saving') : undefined)}
          onClick={() => go('reopen')}
        >
          {t('closing.reopen')}
        </Button>
      )}
      {asking === 'save' ? (
        <PlanDialog
          objective={objective}
          list={undefined}
          today={today}
          onClose={() => setAsking(undefined)}
        />
      ) : null}
      <AchieveDialog
        open={asking === 'achieve'}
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
