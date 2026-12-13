import { describe, expect, it } from 'vitest';
import { example } from '@/mocks/examples';
import { applyPatch, needsOnboarding, type User } from '@/features/account/use-me';

const user = (patch: Partial<User>): User => ({ ...example<User>('getMe'), ...patch });

describe('onboarding completion (design decision 2)', () => {
  it('sends a user without onboarding_completed_at to the onboarding', () => {
    expect(needsOnboarding(user({ onboarding_completed_at: null }))).toBe(true);
    expect(needsOnboarding(user({ onboarding_completed_at: '2026-11-01T12:05:00Z' }))).toBe(false);
  });

  it('applies the write-only onboarding flag optimistically, keeping the first value', () => {
    const fresh = user({ onboarding_completed_at: null });
    expect(
      applyPatch(fresh, { onboarding_completed: true }).onboarding_completed_at,
    ).not.toBeNull();
    const done = user({ onboarding_completed_at: '2026-11-01T12:05:00Z' });
    expect(applyPatch(done, { onboarding_completed: true }).onboarding_completed_at).toBe(
      '2026-11-01T12:05:00Z',
    );
    expect(applyPatch(done, { onboarding_completed: false }).onboarding_completed_at).toBeNull();
    expect(applyPatch(done, { notify_weekly_report: false })).toMatchObject({
      notify_weekly_report: false,
      onboarding_completed_at: '2026-11-01T12:05:00Z',
    });
    expect(applyPatch(done, { onboarding_completed: true })).not.toHaveProperty(
      'onboarding_completed',
    );
  });
});
