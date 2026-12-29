import { Banner } from '@mikairo/ui';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { User } from '@/features/account/use-me';
import { HabitForm } from '@/features/habits/habit-form/habit-form';
import { WIDE_DIALOG } from '@/features/habits/habit-form/habit-dialog-frame';
import { chosenTree } from '@/features/onboarding/first-habit';
import { StepFrame } from '@/features/onboarding/step-frame';
import { nextStep } from '@/features/onboarding/steps';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { components } from '@/shared/api/schema.gen';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type OnboardingAnswers = components['schemas']['OnboardingAnswers'];

/** Where step 11 keeps its draft, apart from the one of `/habits/new`. */
const DRAFT_KEY = 'onboarding:first-habit:draft';

/**
 * Step 11: the first habit, with the habit form of flow 06 inside the onboarding frame. It offers
 * only the areas and the polarity chosen in steps 4 and 5 and creates a free habit; the calendar
 * comes in step 12.
 */
export function FirstHabitStep({
  answers,
  hasHabit,
  user,
}: {
  answers: OnboardingAnswers;
  hasHabit: boolean;
  user: User;
}) {
  const { t } = useTranslation('onboarding');
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_DIALOG);
  const narrowTree = useCallback(
    (tree: readonly LifeAreaTree[]) => chosenTree(tree, answers),
    [answers],
  );
  const onlyOne = answers.intent === 'build' || answers.intent === 'quit';

  if (hasHabit)
    return (
      <StepFrame
        step="first-habit"
        hasPassword={user.has_password}
        title={t('firstHabit.title')}
        subtitle={t('firstHabit.subtitle')}
        onContinue={() => void navigate(`/welcome/${nextStep('first-habit', user.has_password)}`)}
      >
        <Banner
          tone="success"
          title={t('firstHabit.doneTitle')}
          dismissLabel={t('actions.dismiss')}
          action={null}
        >
          {t('firstHabit.done')}
        </Banner>
      </StepFrame>
    );

  return (
    <HabitForm
      draftKey={DRAFT_KEY}
      freeOnly
      wide={wide}
      narrowTree={narrowTree}
      polarityReasons={
        onlyOne
          ? {
              [answers.intent === 'build' ? 'quit' : 'build']: t('firstHabit.polarityNotChosen'),
            }
          : {}
      }
      onCreated={() => void navigate(`/welcome/${nextStep('first-habit', user.has_password)}`)}
      frame={({
        title,
        subtitle,
        page,
        pages,
        onBack,
        banner,
        action,
        busy,
        onSubmit,
        children,
      }) => (
        <StepFrame
          step="first-habit"
          hasPassword={user.has_password}
          title={title}
          subtitle={subtitle}
          subStep={{ current: page, total: pages }}
          onBack={onBack}
          banner={banner}
          actions={action}
          saving={busy}
          onContinue={onSubmit}
        >
          {children}
        </StepFrame>
      )}
    />
  );
}
