/** Persistence of the cookie choice (localStorage, never a cookie). */
export const CONSENT_KEY = 'kairo-consent';

export interface Consent {
  analytics: boolean;
  /** ISO date of the decision. */
  at: string;
}

export function parseConsent(raw: string | null): Consent | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      typeof (value as Consent).analytics === 'boolean' &&
      typeof (value as Consent).at === 'string'
    ) {
      return { analytics: (value as Consent).analytics, at: (value as Consent).at };
    }
  } catch {
    // Corrupt value: ask again.
  }
  return null;
}

export function serializeConsent(analytics: boolean, now: Date = new Date()): string {
  return JSON.stringify({ analytics, at: now.toISOString() } satisfies Consent);
}

export function readConsent(): Consent | null {
  try {
    return parseConsent(localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

export function writeConsent(analytics: boolean): void {
  try {
    localStorage.setItem(CONSENT_KEY, serializeConsent(analytics));
  } catch {
    // Storage blocked: the choice lasts for this page view only.
  }
}
