import { toast } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { HABIT_FORM_DRAFT } from '@/features/habits/habit-form/draft-store';
import { HabitDialogFrame, WIDE_DIALOG } from '@/features/habits/habit-form/habit-dialog-frame';
import { HabitForm, type PlannedCheckpoint } from '@/features/habits/habit-form/habit-form';
import { useObjective } from '@/features/vision/use-vision';
import { queryKeys } from '@/shared/api/query-keys';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * The checkpoint of `/habits/new?objective=&checkpoint=` (flow 21, step 7), `null` when the address
 * names none or it is gone, and undefined while it loads.
 */
function usePlannedCheckpoint(params: URLSearchParams): PlannedCheckpoint | null | undefined {
  const me = useMe();
  const online = useOnline();
  const id = params.get('checkpoint');
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const objective = useObjective((id && params.get('objective')) || undefined, today, online);
  if (!id || objective.error) return null;
  if (!objective.data) return undefined;
  const found = objective.data.checkpoints.find((checkpoint) => checkpoint.id === id);
  return found ? { ...found, objective: objective.data.title } : null;
}

/**
 * The form of `/habits/new` (flow 06), a dialog over the current screen. Closing it asks nothing:
 * the draft stays on this device and is offered on the next visit.
 */
export function HabitFormDialog({ params, onClose, onSaved }: FormDialogProps) {
  const { t } = useTranslation('habitForm');
  const navigate = useNavigate();
  const client = useQueryClient();
  const { pathname } = useLocation();
  const wide = useMediaQuery(WIDE_DIALOG);
  const checkpoint = usePlannedCheckpoint(params);
  if (checkpoint === undefined) return null;
  return (
    <HabitForm
      // A habit of the vision keeps its own draft, so it never mixes with another one half done.
      draftKey={checkpoint ? `${HABIT_FORM_DRAFT}:${checkpoint.id}` : HABIT_FORM_DRAFT}
      wide={wide}
      {...(checkpoint ? { checkpoint } : {})}
      onCreated={({ habit, dueToday }) => {
        // The page of the objective lists the habits of its checkpoints.
        if (checkpoint) void client.invalidateQueries({ queryKey: queryKeys.vision.all });
        // The toast leads to the habit only when the screen under the form does not show it.
        const shown =
          pathname === '/habits' ||
          (pathname === '/today' && dueToday) ||
          (checkpoint !== null && pathname.startsWith('/vision/objectives/'));
        toast(t('create.created', { title: habit.title }), {
          tone: 'success',
          ...(shown
            ? {}
            : {
                undoLabel: t('create.dialog.see'),
                onUndo: () => void navigate(`/habits/${habit.id}`),
              }),
        });
        onSaved();
      }}
      frame={({
        title,
        namesItself,
        hint,
        tabs,
        onBack,
        banner,
        action,
        busy,
        onSubmit,
        children,
      }) => (
        <HabitDialogFrame
          title={t('create.pageTitle')}
          pageTitle={tabs.open === 'place' || namesItself ? undefined : title}
          hint={hint}
          tabs={tabs}
          onBack={onBack}
          onClose={onClose}
          busy={busy}
          compact
          banner={banner}
          actions={action}
          onSubmit={onSubmit}
        >
          {children}
        </HabitDialogFrame>
      )}
    />
  );
}
