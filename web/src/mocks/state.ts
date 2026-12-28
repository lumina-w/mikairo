/**
 * Mock-only session flag, kept in localStorage so a reload keeps the mock
 * signed in or out. Never used outside the mocks.
 */
const KEY = 'kairo.mock.signedIn';
const GOOGLE_KEY = 'kairo.mock.googlePending';
const ONBOARDING_KEY = 'kairo.mock.onboardingPending';
const RESTORE_KEY = 'kairo.mock.restorePending';

/** What the mocked Google account sends: its name and its birth date. */
export const MOCK_GOOGLE_PROFILE = { display_name: 'Ana Google', birth_date: '1996-04-12' };

/** Pending restore of an account pending deletion: `late` answers 410 when it is used. */
export type MockRestore = 'pending' | 'late' | null;

export const mockSession = {
  get signedIn(): boolean {
    try {
      return localStorage.getItem(KEY) !== 'false';
    } catch {
      return true;
    }
  },
  set signedIn(value: boolean) {
    try {
      localStorage.setItem(KEY, String(value));
    } catch {
      /* ignore */
    }
  },
  /** The mock account starts without `onboarding_completed_at` (read once, when the mocks load). */
  get onboardingPending(): boolean {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === 'true';
    } catch {
      return false;
    }
  },
  /** A first Google sign-in waiting for its consents (`provider_signup`). */
  get googlePending(): boolean {
    try {
      return localStorage.getItem(GOOGLE_KEY) === 'true';
    } catch {
      return false;
    }
  },
  set googlePending(value: boolean) {
    try {
      localStorage.setItem(GOOGLE_KEY, String(value));
    } catch {
      /* ignore */
    }
  },
  /** The server-side pending restore a sign-in on an account pending deletion leaves. */
  get restore(): MockRestore {
    try {
      const value = localStorage.getItem(RESTORE_KEY);
      return value === 'pending' || value === 'late' ? value : null;
    } catch {
      return null;
    }
  },
  set restore(value: MockRestore) {
    try {
      if (value) localStorage.setItem(RESTORE_KEY, value);
      else localStorage.removeItem(RESTORE_KEY);
    } catch {
      /* ignore */
    }
  },
};

const SEEN_KEY = 'kairo.mock.seenMilestones';

/** Mock-only list of milestone ids already seen (`*` marks every one), so a reload does not show them again. */
export const mockSeenMilestones = {
  has(id: string): boolean {
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[];
      return seen.includes('*') || seen.includes(id);
    } catch {
      return false;
    }
  },
  add(id: string): void {
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[];
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id]));
    } catch {
      /* ignore */
    }
  },
};
