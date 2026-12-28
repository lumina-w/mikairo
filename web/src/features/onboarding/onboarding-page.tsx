import { PageLoading } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { isFromGoogle, needsOnboarding, useMe } from '@/features/account/use-me';
import {
  AreasStep,
  CalendarStep,
  ChoiceStep,
  ExperienceStep,
  PasswordStep,
  PlanStep,
  PreferencesStep,
  ProfileStep,
  UnderageScreen,
} from '@/features/onboarding/onboarding-steps';
import {
  firstIncompleteStep,
  isStepId,
  readDeviceProgress,
  STEP_IDS,
  type OnboardingState,
} from '@/features/onboarding/steps';
import { FirstHabitStep } from '@/features/onboarding/first-habit-step';
import { useHasHabit, useOnboardingAnswers } from '@/features/onboarding/use-onboarding';

/**
 * Flow 03: twelve steps under `/welcome/<step>`. The account resumes at its first step not done;
 * a later step in the address sends back there, an earlier one can be revisited.
 */
export function OnboardingPage() {
  const { t } = useTranslation('onboarding');
  const { step } = useParams();
  const me = useMe();
  const answers = useOnboardingAnswers();
  const hasHabit = useHasHabit();
  const [underage, setUnderage] = useState(false);

  if (underage) return <UnderageScreen />;
  if (!me.data || !answers.data || hasHabit.data === undefined) {
    return <PageLoading label={t('loading')} mainId="main" />;
  }
  const user = me.data;
  if (!needsOnboarding(user)) return <Navigate to="/today" replace />;

  const state: OnboardingState = {
    answers: answers.data,
    device: readDeviceProgress(user.id),
    hasHabit: hasHabit.data,
    user: {
      birth_date: user.birth_date ?? null,
      birthDateFromGoogle: isFromGoogle(user, 'birth_date'),
      has_password: user.has_password,
    },
  };
  const resume = firstIncompleteStep(state);
  const reachable =
    isStepId(step) &&
    STEP_IDS.indexOf(step) <= STEP_IDS.indexOf(resume) &&
    !(step === 'password' && user.has_password);
  if (!reachable) return <Navigate to={`/welcome/${resume}`} replace />;

  const props = { answers: answers.data, user };
  switch (step) {
    case 'profile':
      return <ProfileStep {...props} onUnderage={() => setUnderage(true)} />;
    case 'password':
      return <PasswordStep {...props} />;
    case 'preferences':
      return <PreferencesStep {...props} />;
    case 'intent':
      return <ChoiceStep {...props} field="intent" />;
    case 'areas':
      return <AreasStep {...props} />;
    case 'experience':
      return <ExperienceStep {...props} />;
    case 'obstacle':
      return <ChoiceStep {...props} field="main_obstacle" />;
    case 'time':
      return <ChoiceStep {...props} field="daily_minutes" />;
    case 'tracking':
      return <ChoiceStep {...props} field="current_tracking" />;
    case 'plan':
      return <PlanStep {...props} />;
    case 'first-habit':
      return <FirstHabitStep {...props} hasHabit={hasHabit.data} />;
    case 'calendar':
      return (
        <CalendarStep
          {...props}
          onIncomplete={() => {
            void me.refetch();
            void answers.refetch();
            void hasHabit.refetch();
          }}
        />
      );
  }
}
