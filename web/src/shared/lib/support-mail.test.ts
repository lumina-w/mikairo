import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportMailto } from '@/shared/lib/support-mail';

const support = vi.hoisted(() => ({ email: 'help@example.test' }));

vi.mock('@/app/env/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/app/env/env')>();
  return {
    env: {
      ...actual.env,
      appName: 'Mi Kairo',
      get supportEmail() {
        return support.email;
      },
    },
  };
});

afterEach(() => {
  support.email = 'help@example.test';
});

describe('reportMailto', () => {
  it('carries the request id in the subject when there is one', () => {
    expect(reportMailto('5f0c')).toBe('mailto:help@example.test?subject=Mi%20Kairo%205f0c');
    expect(reportMailto()).toBe('mailto:help@example.test?subject=Mi%20Kairo');
  });

  it('offers no report without a support address', () => {
    support.email = '';
    expect(reportMailto('5f0c')).toBeNull();
  });
});
