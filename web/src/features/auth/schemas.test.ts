import { describe, expect, it } from 'vitest';
import { loginSchema, recoverSchema, registerSchema, resetSchema } from '@/features/auth/schemas';

// Test values only, never real credentials (gitleaks reads password-like literals as keys).
const VALID_PASSWORD = 'clave123456789'; // gitleaks:allow
const OTHER_PASSWORD = 'clave1234567890'; // gitleaks:allow
const LETTERS_ONLY = 'soloclavelarga'; // gitleaks:allow
const DIGITS_ONLY = '123456789012'; // gitleaks:allow

const issues = (result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => (result.error?.issues ?? []).map((issue) => `${issue.path.join('.')}:${issue.message}`);

describe('auth schemas', () => {
  it('validates the sign in form', () => {
    expect(loginSchema.safeParse({ email: ' ana@correo.com ', password: 'x' })).toMatchObject({
      success: true,
      data: { email: 'ana@correo.com' },
    });
    expect(issues(loginSchema.safeParse({ email: '', password: '' }))).toEqual([
      'email:emailRequired',
      'password:passwordRequired',
    ]);
    expect(issues(loginSchema.safeParse({ email: 'nope', password: 'x' }))).toEqual([
      'email:emailInvalid',
    ]);
  });

  it('applies the password rules and the consents on sign up', () => {
    const base = {
      display_name: 'Ana',
      email: 'ana@correo.com',
      password: VALID_PASSWORD,
      repeat: VALID_PASSWORD,
      terms: true,
      sensitive_data_consent: true,
    };
    expect(registerSchema.safeParse(base).success).toBe(true);
    expect(
      issues(registerSchema.safeParse({ ...base, password: 'corta', repeat: 'corta' })),
    ).toEqual(['password:passwordWeak']);
    expect(issues(registerSchema.safeParse({ ...base, repeat: OTHER_PASSWORD }))).toEqual([
      'repeat:passwordMismatch',
    ]);
    // SR-3: length only, no letter and number rule (design decision 11).
    expect(
      registerSchema.safeParse({ ...base, password: LETTERS_ONLY, repeat: LETTERS_ONLY }).success,
    ).toBe(true);
    expect(issues(registerSchema.safeParse({ ...base, terms: false }))).toContain(
      'terms:termsRequired',
    );
    expect(issues(registerSchema.safeParse({ ...base, sensitive_data_consent: false }))).toContain(
      'sensitive_data_consent:sensitiveRequired',
    );
  });

  it('checks recovery and the new password', () => {
    expect(recoverSchema.safeParse({ email: 'ana@correo.com' }).success).toBe(true);
    expect(
      issues(resetSchema.safeParse({ password: VALID_PASSWORD, repeat: OTHER_PASSWORD })),
    ).toEqual(['repeat:passwordMismatch']);
    expect(resetSchema.safeParse({ password: DIGITS_ONLY, repeat: DIGITS_ONLY }).success).toBe(
      true,
    );
    expect(issues(resetSchema.safeParse({ password: 'abc', repeat: 'abc' }))).toEqual([
      'password:passwordWeak',
    ]);
  });
});
