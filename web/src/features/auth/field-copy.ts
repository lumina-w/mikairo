import type { ButtonLoadingProps } from '@mikairo/ui';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

/** The longest email the server stores (RFC 5321) and the longest password the form takes. */
export const EMAIL_MAX_LENGTH = 254;
/** `display_name`: 1 to 80 characters (flow 01). */
export const NAME_MAX_LENGTH = 80;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Copy every FormField of the auth screens shares: the counter sentence read by screen readers
 * and the messages of the browser checks, translated.
 */
export function useFieldCopy() {
  const { t } = useTranslation('auth');
  return {
    counterLabel: (length: number, maxLength: number) =>
      t('ui.counter', { length, max: maxLength }),
    emailMessages: {
      valueMissing: t('errors.emailRequired'),
      typeMismatch: t('errors.emailInvalid'),
    },
    passwordMessages: { valueMissing: t('errors.passwordRequired') },
    /** A schema message key turned into its text; server messages come translated already. */
    message: (key: string | undefined) => (key ? t(`errors.${key}`, key) : undefined),
  };
}

/**
 * The part of react-hook-form's `register` a library field takes: its checks come from the
 * field's own props, not from the constraints `register` can carry.
 */
export function fieldProps({ name, onBlur, onChange, ref }: UseFormRegisterReturn) {
  return { name, onBlur, onChange, ref };
}

/** The loading state of a library Button while `pending`, with what is running. */
export function busy(pending: boolean, reason: string): ButtonLoadingProps {
  return pending ? { loading: true, loadingReason: reason } : {};
}
