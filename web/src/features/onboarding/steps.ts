import type { components } from '@/shared/api/schema.gen';

type Answers = components['schemas']['OnboardingAnswers'];

/** The twelve steps of flow 03, in order; each is the last segment of its `/welcome/` route. */
export const STEP_IDS = [
  'profile',
  'password',
  'preferences',
  'intent',
  'areas',
  'experience',
  'obstacle',
  'time',
  'tracking',
  'plan',
  'first-habit',
  'calendar',
] as const;

export type StepId = (typeof STEP_IDS)[number];

/**
 * What the server cannot check, remembered on the device: steps 3 and 10, and step 1 when Google
 * already gave the birth date.
 */
export interface DeviceProgress {
  plan?: boolean;
  preferences?: boolean;
  profile?: boolean;
}

export interface OnboardingState {
  answers: Answers;
  device: DeviceProgress;
  hasHabit: boolean;
  user: {
    birth_date: string | null;
    /** Google gave the birth date, so having it does not mean that step 1 was seen. */
    birthDateFromGoogle: boolean;
    has_password: boolean;
  };
}

export function isStepId(value: string | undefined): value is StepId {
  return (STEP_IDS as readonly string[]).includes(value ?? '');
}

/** Whether a step is done; the calendar never is, since finishing it ends the onboarding. */
export function isStepComplete(step: StepId, state: OnboardingState): boolean {
  const { answers, device, hasHabit, user } = state;
  switch (step) {
    case 'profile':
      return user.birth_date !== null && (!user.birthDateFromGoogle || device.profile === true);
    case 'password':
      return user.has_password;
    case 'preferences':
      return device.preferences === true;
    case 'intent':
      return answers.intent !== null;
    case 'areas':
      return answers.focus_areas !== null && answers.focus_areas.length > 0;
    case 'experience':
      return answers.experience_level !== null;
    case 'obstacle':
      return answers.main_obstacle !== null;
    case 'time':
      return answers.daily_minutes !== null;
    case 'tracking':
      return answers.current_tracking !== null;
    case 'plan':
      return device.plan === true;
    case 'first-habit':
      return hasHabit;
    case 'calendar':
      return false;
  }
}

/** Where the account resumes: the first step not done yet. */
export function firstIncompleteStep(state: OnboardingState): StepId {
  return STEP_IDS.find((step) => !isStepComplete(step, state)) ?? 'calendar';
}

/** The step before, skipping the password step of an account that already has one. */
export function previousStep(step: StepId, hasPassword: boolean): StepId | undefined {
  const index = STEP_IDS.indexOf(step);
  const previous = STEP_IDS[index - 1];
  if (previous === 'password' && hasPassword) return STEP_IDS[index - 2];
  return previous;
}

/** The step after, skipping the password step of an account that already has one. */
export function nextStep(step: StepId, hasPassword: boolean): StepId {
  const index = STEP_IDS.indexOf(step);
  const next = STEP_IDS[index + 1] ?? 'calendar';
  if (next === 'password' && hasPassword) return STEP_IDS[index + 2] ?? 'calendar';
  return next;
}

const storageKey = (userId: string) => `onboarding:${userId}`;

/** The device progress of one account; nothing personal, only which screens were seen. */
export function readDeviceProgress(userId: string): DeviceProgress {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    return raw ? (JSON.parse(raw) as DeviceProgress) : {};
  } catch {
    return {};
  }
}

export function writeDeviceProgress(userId: string, progress: DeviceProgress): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(progress));
  } catch {
    // Losing it only shows those steps again.
  }
}
