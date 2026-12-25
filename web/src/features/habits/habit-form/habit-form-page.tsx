import { SteppedFormTemplate, toast } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { HABIT_FORM_DRAFT } from '@/features/habits/habit-form/draft-store';
import { HabitForm } from '@/features/habits/habit-form/habit-form';

/** `/habits/new` (flow 06): the habit form on a full-screen stepped template. */
export function HabitFormPage() {
  const { t } = useTranslation('habitForm');
  const navigate = useNavigate();
  return (
    <HabitForm
      draftKey={HABIT_FORM_DRAFT}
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
