import { SteppedFormTemplate, toast } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { HABIT_FORM_DRAFT } from '@/features/habits/habit-form/draft-store';
import { HabitForm, type PlannedCheckpoint } from '@/features/habits/habit-form/habit-form';
import { useObjective } from '@/features/vision/use-vision';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * The checkpoint of `/habits/new?objective=&checkpoint=` (flow 21, step 7), `null` when the address
 * names none or it is gone, and undefined while it loads.
 */
function usePlannedCheckpoint(): PlannedCheckpoint | null | undefined {
  const [params] = useSearchParams();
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

/** `/habits/new` (flow 06): the habit form on a full-screen stepped template. */
export function HabitFormPage() {
  const checkpoint = usePlannedCheckpoint();
  return checkpoint === undefined ? <PageLoader /> : <HabitFormScreen checkpoint={checkpoint} />;
}

function HabitFormScreen({ checkpoint }: { checkpoint: PlannedCheckpoint | null }) {
  const { t } = useTranslation('habitForm');
  const navigate = useNavigate();
  return (
    <HabitForm
      // A habit of the vision keeps its own draft, so it never mixes with another one half done.
      draftKey={checkpoint ? `${HABIT_FORM_DRAFT}:${checkpoint.id}` : HABIT_FORM_DRAFT}
      {...(checkpoint ? { checkpoint } : {})}
      onCreated={({ habit, dueToday }) => {
        toast(t('create.created', { title: habit.title }), { tone: 'success' });
        void navigate(dueToday ? `/today?habit=${habit.id}` : `/habits/${habit.id}`, {
          replace: true,
        });
      }}
      frame={({
        title,
        subtitle,
        step,
        total,
        onBack,
        banner,
        action,
        busy,
        onSubmit,
        children,
      }) => (
        <SteppedFormTemplate
          documentTitle={t('create.pageTitle')}
          title={title}
          subtitle={subtitle}
          progress={{
            label: t('create.progress', { step, total }),
            name: t('create.pageTitle'),
            step,
            total,
          }}
          close={{ label: t('create.close'), onClose: () => void navigate(-1) }}
          {...(onBack ? { back: { label: t('create.back'), onBack } } : {})}
          busy={busy}
          banner={banner}
          actions={action}
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {children}
        </SteppedFormTemplate>
      )}
    />
  );
}
