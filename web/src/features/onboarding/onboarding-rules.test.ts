import { describe, expect, it } from 'vitest';
import { ageOn, latestAdultBirthDate, todayIn } from '@/features/onboarding/age';
import { startingPlan } from '@/features/onboarding/starting-plan';
import {
  firstIncompleteStep,
  nextStep,
  previousStep,
  type OnboardingState,
} from '@/features/onboarding/steps';

const empty = {
  intent: null,
  focus_areas: null,
  experience_level: null,
  main_obstacle: null,
  daily_minutes: null,
  current_tracking: null,
  updated_at: null,
};
const answered = {
  ...empty,
  intent: 'build' as const,
  focus_areas: ['health' as const],
  experience_level: 2,
  main_obstacle: 'forgetting' as const,
  daily_minutes: '15' as const,
  current_tracking: 'none' as const,
};
const fresh: OnboardingState = {
  answers: empty,
  device: {},
  hasHabit: false,
  user: { birth_date: null, birthDateFromGoogle: false, has_password: false },
};

describe('the step resolver', () => {
  it('starts at the profile and resumes at the first step not done', () => {
    expect(firstIncompleteStep(fresh)).toBe('profile');
    const profiled = { ...fresh, user: { ...fresh.user, birth_date: '1990-01-01' } };
    expect(firstIncompleteStep(profiled)).toBe('password');
    const withPassword = { ...profiled, user: { ...profiled.user, has_password: true } };
    expect(firstIncompleteStep(withPassword)).toBe('preferences');
    expect(firstIncompleteStep({ ...withPassword, device: { preferences: true } })).toBe('intent');
  });

  it('shows the profile once to an account whose birth date came from Google', () => {
    const google = {
      ...fresh,
      user: { birth_date: '1990-01-01', birthDateFromGoogle: true, has_password: false },
    };
    expect(firstIncompleteStep(google)).toBe('profile');
    expect(firstIncompleteStep({ ...google, device: { profile: true } })).toBe('password');
  });

  it('needs every answer, the plan seen and a habit before the calendar', () => {
    const base = {
      ...fresh,
      user: { birth_date: '1990-01-01', birthDateFromGoogle: false, has_password: true },
      device: { preferences: true },
    };
    expect(firstIncompleteStep({ ...base, answers: { ...answered, daily_minutes: null } })).toBe(
      'time',
    );
    expect(firstIncompleteStep({ ...base, answers: { ...answered, focus_areas: [] } })).toBe(
      'areas',
    );
    expect(firstIncompleteStep({ ...base, answers: answered })).toBe('plan');
    const planned = { ...base, answers: answered, device: { preferences: true, plan: true } };
    expect(firstIncompleteStep(planned)).toBe('first-habit');
    expect(firstIncompleteStep({ ...planned, hasHabit: true })).toBe('calendar');
  });

  it('skips the password step of an account that has one, both ways', () => {
    expect(nextStep('profile', true)).toBe('preferences');
    expect(nextStep('profile', false)).toBe('password');
    expect(previousStep('preferences', true)).toBe('profile');
    expect(previousStep('preferences', false)).toBe('password');
    expect(previousStep('profile', false)).toBeUndefined();
    expect(nextStep('calendar', true)).toBe('calendar');
  });
});

describe('the age', () => {
  it('turns 18 on the birthday, not the day before (R31)', () => {
    expect(ageOn('2008-12-21', '2026-12-21')).toBe(18);
    expect(ageOn('2008-12-22', '2026-12-21')).toBe(17);
    expect(ageOn('2000-02-29', '2026-02-28')).toBe(25);
    expect(ageOn('not a date', '2026-12-21')).toBeNull();
    expect(latestAdultBirthDate('2026-12-21')).toBe('2008-12-21');
    expect(ageOn(latestAdultBirthDate('2026-12-21'), '2026-12-21')).toBe(18);
    expect(latestAdultBirthDate('2028-02-29')).toBe('2010-02-28');
  });

  it('reads today in the account timezone', () => {
    const late = new Date('2026-12-22T03:00:00Z');
    expect(todayIn('America/Bogota', late)).toBe('2026-12-21');
    expect(todayIn('UTC', late)).toBe('2026-12-22');
  });
});

describe('the starting point', () => {
  it('waits for every answer', () => {
    expect(startingPlan(empty)).toBeNull();
    expect(startingPlan({ ...answered, focus_areas: [] })).toBeNull();
  });

  it('sets the level, the habit count and the minimum from experience and time', () => {
    expect(startingPlan(answered)).toMatchObject({
      level: 'beginner',
      habits: 1,
      minimum: { from: 2, to: 5 },
      tip: 'reminders',
      intent: 'build',
      areas: ['health'],
    });
    expect(
      startingPlan({
        ...answered,
        experience_level: 4,
        daily_minutes: '30',
        main_obstacle: 'time',
      }),
    ).toMatchObject({
      level: 'intermediate',
      habits: 2,
      minimum: { from: 5, to: 10 },
      tip: 'calendar',
    });
    expect(
      startingPlan({
        ...answered,
        experience_level: 8,
        daily_minutes: '60_plus',
        main_obstacle: 'motivation',
      }),
    ).toMatchObject({
      level: 'advanced',
      habits: 3,
      minimum: { from: 10, to: 15 },
      tip: 'rewards',
    });
    expect(startingPlan({ ...answered, main_obstacle: 'consistency' })?.tip).toBe('freeze');
  });
});
