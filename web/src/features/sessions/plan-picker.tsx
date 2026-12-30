import { BacklogPickerSheet, type BacklogPickerSheetNewItemProps } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { type Backlog, itemsOf, stagesOf } from '@/features/habits/habit-plan/backlog-order';
import { type DraftEntry, PLAN_LIMIT } from '@/features/sessions/session-plan';

/** The pending items of a backlog that are not in the plan yet, chosen to join it (flow 16). */
export function PlanPicker({
  open,
  habitTitle,
  backlog,
  planned,
  newItem,
  onAdd,
  onClose,
}: {
  open: boolean;
  habitTitle: string;
  /** Undefined until it loads. */
  backlog: Backlog | undefined;
  /** The backlog items already in the plan. */
  planned: readonly string[];
  /** Writes a new item, only while the session runs. */
  newItem?: BacklogPickerSheetNewItemProps | undefined;
  onAdd: (entries: DraftEntry[]) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation('sessions');
  const groups = backlog
    ? [
        { id: 'loose', title: t('setup.noStage'), stage: null },
        ...stagesOf(backlog).map((stage) => ({
          id: stage.id,
          title: stage.title,
          stage: stage.id,
        })),
      ]
        .map((group) => ({
          id: group.id,
          title: group.title,
          items: itemsOf(backlog, group.stage)
            .filter((item) => !item.done_at && !planned.includes(item.id))
            .map((item) => ({ id: item.id, title: item.title })),
        }))
        .filter((group) => group.items.length)
    : [];
  const titleOf = (id: string) => backlog?.items.find((item) => item.id === id)?.title ?? '';
  return (
    <BacklogPickerSheet
      open={open}
      title={t('plan.addFromBacklog')}
      description={habitTitle}
      groups={groups}
      plannedCount={planned.length}
      limit={PLAN_LIMIT}
      limitReason={t('plan.limit', { limit: PLAN_LIMIT })}
      emptyLabel={t('plan.nothingPending')}
      addLabel={(count) => t('plan.add', { count })}
      addDisabledReason={t('plan.pickOne')}
      cancelLabel={t('plan.cancel')}
      closeLabel={t('plan.close')}
      countLabel={(count, limit) => t('plan.inPlan', { count, limit })}
      locale={i18n.language}
      {...newItem}
      onClose={onClose}
      onAdd={(ids) => onAdd(ids.map((id) => ({ item: id, title: titleOf(id), moved: false })))}
    />
  );
}
