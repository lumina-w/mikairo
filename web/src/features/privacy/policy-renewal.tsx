import { Banner, Button, InterstitialTemplate, Link, Text } from '@mikairo/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, RotateCw, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useSearchParams } from 'react-router';
import { env } from '@/app/env/env';
import { useMe, type User } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { DELETE_PARAM, DeleteAccountSheet } from '@/features/privacy/delete-account-sheet';
import { api, unwrap } from '@/shared/api/client';
import { describeError } from '@/shared/api/describe-error';
import { enumsQueryOptions } from '@/shared/api/enums';
import { queryKeys } from '@/shared/api/query-keys';

/**
 * Accepts the policy in force: the version comes from `/meta/enums`, never from the client, and
 * the answer is the account with `privacy_policy_current` true again.
 */
function useAcceptPolicy() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { privacy_policy_version: version } = await client.query(enumsQueryOptions());
      return unwrap(api.POST('/me/privacy-acceptance', { body: { version } }));
    },
    onSuccess: (user) => client.setQueryData(queryKeys.me.detail(), user),
  });
}

/**
 * The renewal screen (flow 05, decision 5): a new privacy policy is accepted before anything
 * else opens. It sums up what changed, links to the full policy and offers to delete the account
 * instead.
 */
function PolicyRenewalPage({ user }: { user: User }) {
  const { t } = useTranslation(['settings', 'common']);
  const accept = useAcceptPolicy();
  const [params] = useSearchParams();
  const [deleting, setDeleting] = useState(() => params.has(DELETE_PARAM));
  const [failure, setFailure] = useState<string | undefined>();
  const title = t('privacy.renewal.title');
  const send = () => {
    setFailure(undefined);
    accept.mutate(undefined, { onError: (error) => setFailure(describeError(error)) });
  };

  return (
    <>
      <InterstitialTemplate
        mainId="main"
        productName={env.appName}
        tagline={t('common:app.tagline')}
        documentTitle={t('common:pageTitle', { page: title })}
        title={title}
        subtitle={t('privacy.renewal.subtitle')}
        banner={
          failure ? (
            <Banner
              tone="error"
              title={t('privacy.renewal.failedTitle')}
              dismissLabel={t('privacy.dismissAlert')}
              onDismiss={() => setFailure(undefined)}
              action={
                <Button variant="secondary" size="sm" icon={RotateCw} onClick={send}>
                  {t('privacy.tryAgain')}
                </Button>
              }
            >
              {failure}
            </Banner>
          ) : undefined
        }
        actions={
          <>
            <Button
              icon={Check}
              fullWidth
              onClick={send}
              {...busy(accept.isPending, t('privacy.renewal.accepting'))}
            >
              {t('privacy.renewal.accept')}
            </Button>
            <Button variant="secondary" icon={Trash2} fullWidth onClick={() => setDeleting(true)}>
              {t('privacy.deleteAccount')}
            </Button>
          </>
        }
        footer={
          env.privacyPolicyUrl ? (
            <Link
              href={env.privacyPolicyUrl}
              externalLabel={t('common:a11y.newWindow')}
              variant="standalone"
            >
              {t('privacy.renewal.readPolicy')}
            </Link>
          ) : undefined
        }
      >
        <Text as="p" variant="body">
          {t('privacy.renewal.changes')}
        </Text>
      </InterstitialTemplate>
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} user={user} />
    </>
  );
}

/**
 * The app opens only once the accepted policy is the one in force; the API does not block other
 * calls, so the PWA does. Used inside RequireAuth, so `/me` is known here.
 */
export function RequireCurrentPolicy({ children }: { children?: ReactNode }) {
  const me = useMe();
  if (me.data && !me.data.privacy_policy_current) return <PolicyRenewalPage user={me.data} />;
  return children ?? <Outlet />;
}
