import { type MenuItem, ObjectiveCard, Stack, Text, toast, VisionBoard } from '@mikairo/ui';
import { CircleSlash } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { type BoardStatus, COLUMNS } from '@/features/vision/board-order';
import { AchieveDialog, DropDialog } from '@/features/vision/closing-dialogs';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import { isOpen } from '@/features/vision/objective-status';
import {
  type CardMove,
  type Objective,
  useMoveCard,
  type Vision,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';

/** How many cards a column shows before "Show more". */
const SHOWN = 5;

/**
 * The objectives of a year by status (flow 27, steps 1 and 2): the person moves each card by hand.
 * Achieved takes only what is met, and asks first when it has no measure. The dropped ones, when
 * the filter brings them, stay under the board.
 */
export function VisionColumns({
  vision,
  objectives,
  editable,
  today,
  online,
  onOpen,
}: {
  vision: Vision;
  /** The ones the filters let through, in their order. */
  objectives: readonly Objective[];
  editable: boolean;
  today: LocalDate;
  online: boolean;
  /** Shows the summary of an objective. */
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t } = useTranslation('vision');
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const explain = useVisionError();
  const move = useMoveCard(vision.year);
  const [achieving, setAchieving] = useState<CardMove>();
  const [dropping, setDropping] = useState<Objective>();
  const send = (card: CardMove, achieves = false) =>
    move.mutate(card, {
      onError: (error) => toast(explain(error)),
      onSuccess: () => {
        if (achieves) toast(t('closing.done.achieve'), { tone: 'success' });
      },
    });
  const blocked = !online ? t('offlineReason') : editable ? undefined : t('board.past');

  const card = (objective: Objective, action?: ReactNode) => {
    const figure = text.figure(objective);
    const [image] = objective.images;
    const next = text.next(objective, today);
    return (
      <ObjectiveCard
        key={objective.id}
        headingLevel={3}
        area={areaOf(objective.area)}
        title={objective.title}
        link={<ObjectiveLink objective={objective} onOpen={onOpen} />}
        {...(objective.priority === 'high' ? { priorityLabel: t('priority.highLabel') } : {})}
        {...(image ? { image: image.url } : {})}
        {...(figure ? { figure } : {})}
        progress={objective.progress_pct}
        expected={objective.expected_pct}
        behind={objective.pace === 'behind'}
        progressText={text.pace(objective)}
        {...(next ? { next } : {})}
        status={objective.status}
        statusLabel={t(`status.${objective.status}`)}
        deadline={text.deadline(objective)}
        {...(action ? { action } : {})}
        {...(action ? {} : { as: 'li' as const })}
      />
    );
  };
  const drop = (objective: Objective): MenuItem => ({
    value: 'drop',
    label: t('closing.drop'),
    icon: CircleSlash,
    ...blockedBy(blocked),
    onSelect: () => setDropping(objective),
  });

  const columns = COLUMNS.map((status) => ({
    value: status,
    title: t(`status.${status}`),
    emptyLabel: t(`board.column.${status}`),
    items: objectives
      .filter((objective) => objective.status === status)
      .map((objective) => ({
        id: objective.id,
        name: objective.title,
        ...(isOpen(objective.status) ? { menu: [drop(objective)] } : {}),
        render: (action: ReactNode) => card(objective, action),
      })),
  }));
  const dropped = objectives.filter(({ status }) => status === 'dropped');

  return (
    <>
      <VisionBoard
        aria-label={t('board.list')}
        columns={columns}
        limit={SHOWN}
        // What is going on comes first on a phone, when there is something.
        defaultColumn={
          (['active', 'planned', 'achieved'] as const).find((column) =>
            objectives.some(({ status }) => status === column),
          ) ?? 'planned'
        }
        labels={{
          move: (name) => t('board.move', { name }),
          moveTo: (column) => t('board.moveTo', { column }),
          moveUp: t('board.moveUp'),
          moveDown: t('board.moveDown'),
          moved: (name, column, place, total) => t('board.moved', { name, column, place, total }),
          more: (hidden) => t('board.more', { hidden }),
          less: t('board.less'),
        }}
        {...blockedBy(blocked)}
        onMove={(id, column, before) => {
          const to = { id, status: column as BoardStatus, before };
          const objective = objectives.find((item) => item.id === id);
          if (!objective || to.status !== 'achieved' || objective.status === 'achieved') {
            send(to);
            return;
          }
          const missing = text.notMet(objective);
          if (missing) toast(missing);
          else if (objective.target === null) setAchieving(to);
          else send(to, true);
        }}
      />
      {dropped.length > 0 ? (
        <Stack as="section" gap={3} aria-labelledby="vision-dropped">
          <Text as="h2" id="vision-dropped" variant="heading3">
            {t('board.dropped')}
          </Text>
          <Stack as="ul" columns={2} gap={4}>
            {dropped.map((objective) => card(objective))}
          </Stack>
        </Stack>
      ) : null}
      <AchieveDialog
        open={achieving !== undefined}
        verification={objectives.find(({ id }) => id === achieving?.id)?.verification}
        loading={false}
        onCancel={() => setAchieving(undefined)}
        onConfirm={() => {
          if (achieving) send(achieving, true);
          setAchieving(undefined);
        }}
      />
      {dropping ? <DropDialog objective={dropping} onClose={() => setDropping(undefined)} /> : null}
    </>
  );
}
