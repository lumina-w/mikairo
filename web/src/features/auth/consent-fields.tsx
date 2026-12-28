import { CheckboxField, Link } from '@mikairo/ui';
import type { ReactNode } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { fieldProps } from '@/features/auth/field-copy';

/** The privacy policy in a new tab, inside the text of a consent. */
export function PolicyLink({ children }: { children?: ReactNode }) {
  const { t } = useTranslation('auth');
  return env.privacyPolicyUrl ? (
    <Link
      href={env.privacyPolicyUrl}
      target="_blank"
      rel="noreferrer noopener"
      externalLabel={t('ui.newTab')}
    >
      {children}
    </Link>
  ) : (
    <>{children}</>
  );
}

/**
 * The two consents of every new account (Law 1581): the privacy policy and, separately, the
 * treatment of sensitive data. Shared by the email sign up and the completion of a Google account.
 */
export function ConsentFields({
  terms,
  sensitive,
  termsError,
  sensitiveError,
}: {
  terms: UseFormRegisterReturn;
  sensitive: UseFormRegisterReturn;
  termsError?: string;
  sensitiveError?: string;
}) {
  const { t } = useTranslation('auth');
  return (
    <>
      <CheckboxField
        required
        requiredMessage={t('errors.termsRequired')}
        error={termsError}
        {...fieldProps(terms)}
      >
        <Trans t={t} i18nKey="register.terms" components={{ link: <PolicyLink /> }} />
      </CheckboxField>
      <CheckboxField
        required
        requiredMessage={t('errors.sensitiveRequired')}
        helper={t('register.sensitiveHelp')}
        error={sensitiveError}
        {...fieldProps(sensitive)}
      >
        <Trans t={t} i18nKey="register.sensitive" components={{ link: <PolicyLink /> }} />
      </CheckboxField>
    </>
  );
}
