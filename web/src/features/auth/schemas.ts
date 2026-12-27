// zod/mini keeps the auth routes light (the sign-in screen is the first load for most visits).
import { z } from 'zod/mini';

/** SR-3: at least 12 characters (the server also checks breached and common passwords). */
export const PASSWORD_MIN_LENGTH = 12;

/**
 * Password rules shown live in the register form (artboard 3d). SR-3 has no
 * composition rule (design decision 11: the design's "a letter and a number"
 * is superseded). The server applies its own validators too.
 */
export const passwordRules = {
  length: (value: string) => value.length >= PASSWORD_MIN_LENGTH,
  notEmail: (value: string, email: string) =>
    !email || value.trim().toLowerCase() !== email.trim().toLowerCase(),
};

export const emailSchema = z.pipe(
  z.string().check(z.trim(), z.minLength(1, 'emailRequired')),
  z.email('emailInvalid'),
);

const nameSchema = z.string().check(z.trim(), z.minLength(1, 'nameRequired'), z.maxLength(80));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().check(z.minLength(1, 'passwordRequired')),
});

export const registerSchema = z
  .object({
    display_name: nameSchema,
    email: emailSchema,
    password: z.string(),
    repeat: z.string(),
    terms: z.literal(true, { error: 'termsRequired' }),
    sensitive_data_consent: z.literal(true, { error: 'sensitiveRequired' }),
  })
  .check(
    z.refine(
      (data) =>
        passwordRules.length(data.password) && passwordRules.notEmail(data.password, data.email),
      { path: ['password'], message: 'passwordWeak' },
    ),
    // The API takes one password; the repeat is checked here only (owner decision of 18-12-2026).
    z.refine((data) => data.password === data.repeat, {
      path: ['repeat'],
      message: 'passwordMismatch',
    }),
  );

/** The tabs of the sign up, in order. */
export const REGISTER_STEPS = ['account', 'email', 'password', 'permissions'] as const;
export type RegisterStep = (typeof REGISTER_STEPS)[number];

/** Whether each tab of the sign up is complete, with the same rules as `registerSchema`. */
export function registerProgress(
  values: Partial<Record<keyof RegisterValues, unknown>>,
): Record<RegisterStep, boolean> {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const password = text(values.password);
  return {
    account: nameSchema.safeParse(text(values.display_name)).success,
    email: emailSchema.safeParse(text(values.email)).success,
    password:
      passwordRules.length(password) &&
      passwordRules.notEmail(password, text(values.email)) &&
      password === values.repeat,
    permissions: values.terms === true && values.sensitive_data_consent === true,
  };
}

/** First Google sign-in of a new account (`provider_signup` flow): name and the same consents as the email signup. */
export const providerSignupSchema = z.object({
  display_name: nameSchema,
  terms: z.literal(true, { error: 'termsRequired' }),
  sensitive_data_consent: z.literal(true, { error: 'sensitiveRequired' }),
});

export const recoverSchema = z.object({ email: emailSchema });

export const resetSchema = z.object({ password: z.string(), repeat: z.string() }).check(
  z.refine((data) => passwordRules.length(data.password), {
    path: ['password'],
    message: 'passwordWeak',
  }),
  z.refine((data) => data.password === data.repeat, {
    path: ['repeat'],
    message: 'passwordMismatch',
  }),
);

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ProviderSignupValues = z.infer<typeof providerSignupSchema>;
export type RecoverValues = z.infer<typeof recoverSchema>;
export type ResetValues = z.infer<typeof resetSchema>;

/** Server consent errors (allauth `param`) mapped to the form fields. */
export const consentParams: Record<string, 'terms' | 'sensitive_data_consent'> = {
  accept_privacy_policy: 'terms',
  privacy_policy_version: 'terms',
  sensitive_data_consent: 'sensitive_data_consent',
};
