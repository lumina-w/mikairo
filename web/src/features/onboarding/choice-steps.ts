import type { StepId } from '@/features/onboarding/steps';

/** The onboarding answers picked from a few option cards, shared by flow 03 and settings. */
export type ChoiceField = 'intent' | 'main_obstacle' | 'daily_minutes' | 'current_tracking';

export const choiceSteps: Record<
  ChoiceField,
  { step: StepId; copy: string; options: readonly string[]; withDescription?: boolean }
> = {
  intent: {
    step: 'intent',
    copy: 'intent',
    options: ['build', 'quit', 'both'],
    withDescription: true,
  },
  main_obstacle: {
    step: 'obstacle',
    copy: 'obstacle',
    options: ['time', 'motivation', 'forgetting', 'consistency'],
  },
  daily_minutes: { step: 'time', copy: 'time', options: ['5', '15', '30', '60_plus'] },
  current_tracking: { step: 'tracking', copy: 'tracking', options: ['none', 'paper', 'other_app'] },
};
