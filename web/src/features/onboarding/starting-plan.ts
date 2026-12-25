import type { components } from '@/shared/api/schema.gen';

type Answers = components['schemas']['OnboardingAnswers'];

export type StartingLevel = 'advanced' | 'beginner' | 'intermediate';
export type StartingTip = 'calendar' | 'freeze' | 'reminders' | 'rewards';

export interface StartingPlan {
  areas: components['schemas']['LifeAreaKey'][];
  /** How many habits to start with. */
  habits: 1 | 2 | 3;
  intent: components['schemas']['OnboardingIntent'];
  level: StartingLevel;
  /** The suggested daily minimum, in minutes, for the first habit form's helper text. */
  minimum: { from: number; to: number };
  tip: StartingTip;
}

/**
 * The starting point of `api/docs/product/onboarding.md` (Starting point rules), computed on the
 * device from the six answers; null while any is missing.
 */
export function startingPlan(answers: Answers): StartingPlan | null {
  const {
    current_tracking: tracking,
    daily_minutes: minutes,
    experience_level: experience,
    focus_areas: areas,
    intent,
    main_obstacle: obstacle,
  } = answers;
  if (!intent || !areas?.length || experience === null || !obstacle || !minutes || !tracking) {
    return null;
  }
  const level: StartingLevel =
    experience <= 3 ? 'beginner' : experience <= 7 ? 'intermediate' : 'advanced';
  // The rules fix 2 to 5 minutes for 5 or 15 a day and only "higher" beyond; these are the steps.
  const minimum =
    minutes === '5' || minutes === '15'
      ? { from: 2, to: 5 }
      : minutes === '30'
        ? { from: 5, to: 10 }
        : { from: 10, to: 15 };
  const tips: Record<typeof obstacle, StartingTip> = {
    forgetting: 'reminders',
    time: 'calendar',
    motivation: 'rewards',
    consistency: 'freeze',
  };
  return {
    areas,
    habits: level === 'beginner' ? 1 : level === 'intermediate' ? 2 : 3,
    intent,
    level,
    minimum,
    tip: tips[obstacle],
  };
}
