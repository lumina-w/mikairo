import { Stack } from '@/shared/ui/atoms/stack';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { CheckboxField } from '@/shared/ui/molecules/checkbox-field';
import { PolicyLink } from '@/shared/ui/molecules/policy-link';
import { FieldMessage } from '@/shared/ui/atoms/label';

/**
 * The two consents of every new account (Law 1581): the privacy policy and,
 * separately, the treatment of sensitive data. Shared by the email signup and
 * the completion of a first Google sign-in.
 */
export function ConsentFields({
  terms,
  sensitive,
  termsError,
  sensitiveError,
}: {
  terms: UseFormRegisterReturn;
  sensitive: UseFormRegisterReturn;
  termsError: boolean;
  sensitiveError: boolean;
}) {
  const { t } = useTranslation('auth');
  return (
    <>
      <Stack gap="1">
        <CheckboxField
          control={terms}
          invalid={termsError}
          describedBy={termsError ? 'terms-error' : undefined}
        >
          <Trans
            t={t}
            i18nKey="register.terms"
            components={{ link: <PolicyLink href={env.privacyPolicyUrl} /> }}
          />
        </CheckboxField>
        {termsError ? (
          <FieldMessage id="terms-error" tone="error">
            {t('errors.termsRequired')}
          </FieldMessage>
        ) : null}
      </Stack>
      <Stack gap="1">
        <CheckboxField control={sensitive} invalid={sensitiveError} describedBy="sensitive-help">
          <Trans
            t={t}
            i18nKey="register.sensitive"
            components={{ link: <PolicyLink href={env.privacyPolicyUrl} /> }}
          />
        </CheckboxField>
        <FieldMessage id="sensitive-help" tone={sensitiveError ? 'error' : 'helper'}>
          {sensitiveError ? t('errors.sensitiveRequired') : t('register.sensitiveHelp')}
        </FieldMessage>
      </Stack>
    </>
  );
}
