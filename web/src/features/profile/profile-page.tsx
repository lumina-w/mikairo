import {
  Avatar,
  Banner,
  Button,
  Card,
  ListRow,
  ListSection,
  PageLoading,
  PageTemplate,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { Camera, Mail, User as UserIcon, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { shouldFocusHeading } from '@/app/routing/route-focus';
import { shownName } from '@/features/account/shown-name';
import { type User, useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { EMAIL_PARAM, EmailSheet } from '@/features/profile/email-sheet';
import { NameSheet } from '@/features/profile/name-sheet';
import { pickImage } from '@/features/profile/pick-image';
import { UnreadableImage } from '@/features/profile/square-photo';
import { useCancelEmailChange, useRemovePhoto, useSetPhoto } from '@/features/profile/use-profile';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';

/** Why a control that needs the network cannot be used now, in the shape a Button takes. */
function useOnlineOnly() {
  const { t } = useTranslation('common');
  return useOnline() ? {} : ({ disabled: true, disabledReason: t('onlineOnly') } as const);
}

/** The photo with the ways to change and remove it; the initials show while there is none. */
function PhotoCard({ user }: { user: User }) {
  const { t } = useTranslation('settings');
  const offline = useOnlineOnly();
  const set = useSetPhoto();
  const remove = useRemovePhoto();
  const error = set.error ?? remove.error;
  const choose = () =>
    pickImage((file) => {
      remove.reset();
      set.mutate(file, { onSuccess: () => toast(t('photo.saved')) });
    });
  return (
    <Stack gap={3}>
      {error ? (
        <Banner
          tone="error"
          title={t('photo.failedTitle')}
          dismissLabel={t('edit.dismiss')}
          onDismiss={() => {
            set.reset();
            remove.reset();
          }}
          action={
            <Button variant="secondary" size="sm" icon={Camera} {...offline} onClick={choose}>
              {t('photo.other')}
            </Button>
          }
        >
          {error instanceof UnreadableImage ? t('photo.unreadable') : describeError(error)}
        </Banner>
      ) : null}
      <Card>
        <Stack direction="horizontal" gap={4} align="center" wrap>
          <Avatar name={shownName(user)} src={user.photo_url ?? undefined} size="lg" />
          <Stack gap={2}>
            <Stack direction="horizontal" gap={2} wrap>
              <Button
                variant="secondary"
                size="sm"
                icon={Camera}
                {...(set.isPending ? busy(true, t('edit.saving')) : offline)}
                onClick={choose}
              >
                {user.photo_url ? t('photo.change') : t('photo.add')}
              </Button>
              {user.photo_url ? (
                <Button
                  variant="ghost"
                  size="sm"
                  {...(remove.isPending ? busy(true, t('edit.saving')) : offline)}
                  onClick={() => {
                    set.reset();
                    remove.mutate(undefined, { onSuccess: () => toast(t('photo.removed')) });
                  }}
                >
                  {t('photo.remove')}
                </Button>
              ) : null}
            </Stack>
            <Text as="p" variant="caption" tone="muted">
              {t('photo.help')}
            </Text>
          </Stack>
        </Stack>
      </Card>
    </Stack>
  );
}

/** The email change waiting for its link, with the way to drop it. */
function PendingEmail({ email }: { email: string }) {
  const { t } = useTranslation('settings');
  const offline = useOnlineOnly();
  const cancel = useCancelEmailChange();
  return (
    <Banner
      tone="info"
      title={t('email.pendingTitle')}
      action={
        <Button
          variant="secondary"
          size="sm"
          icon={X}
          {...(cancel.isPending ? busy(true, t('edit.saving')) : offline)}
          onClick={() =>
            cancel.mutate(undefined, {
              onSuccess: () => toast(t('email.cancelled')),
              onError: (error) => toast(describeError(error), { tone: 'info' }),
            })
          }
        >
          {t('email.cancel')}
        </Button>
      }
    >
      {t('email.pendingBody', { email })}
    </Banner>
  );
}

/** My profile (flow 04), opened from the avatar of the header: the photo, the name and the email. */
export function ProfilePage() {
  const { t } = useTranslation(['settings', 'common', 'onboarding']);
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<'name' | 'email' | null>(() =>
    params.has(EMAIL_PARAM) ? 'email' : null,
  );
  const title = t('common:nav.profile');
  const close = () => {
    setOpen(null);
    if (params.has(EMAIL_PARAM)) setParams({}, { replace: true });
  };
  return (
    <PageTemplate
      title={title}
      description={t('photo.pageHelp')}
      documentTitle={t('common:pageTitle', { page: title })}
      focusTitle={shouldFocusHeading()}
    >
      {me.data ? (
        <Stack gap={6}>
          <PhotoCard user={me.data} />
          <ListSection
            title={t('edit.yourData')}
            banner={
              me.data.pending_email ? <PendingEmail email={me.data.pending_email} /> : undefined
            }
          >
            <ListRow
              as="li"
              divider
              icon={UserIcon}
              title={t('onboarding:profile.name')}
              value={me.data.display_name}
              control="chevron"
              onClick={() => setOpen('name')}
            />
            <ListRow
              as="li"
              divider
              icon={Mail}
              title={t('onboarding:profile.email')}
              value={me.data.email}
              control="chevron"
              onClick={() => setOpen('email')}
            />
          </ListSection>
          <NameSheet user={me.data} open={open === 'name'} onClose={close} />
          <EmailSheet user={me.data} open={open === 'email'} onClose={close} />
        </Stack>
      ) : (
        <PageLoading label={title} />
      )}
    </PageTemplate>
  );
}
