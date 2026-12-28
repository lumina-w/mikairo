import {
  Avatar,
  Banner,
  Button,
  FormField,
  PhotoField,
  ProviderButton,
  Stack,
  toast,
} from '@mikairo/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shownName } from '@/features/account/shown-name';
import { type User, useMe } from '@/features/account/use-me';
import {
  busy,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  useFieldCopy,
} from '@/features/auth/field-copy';
import { startGoogleSignIn } from '@/features/auth/use-auth';
import { ageOn, MINIMUM_AGE } from '@/features/onboarding/age';
import { EMAIL_PARAM } from '@/features/profile/email-param';
import { usePhotoDraft } from '@/features/profile/use-photo-draft';
import {
  ProfilePartFailed,
  useCancelEmailChange,
  useSaveProfile,
} from '@/features/profile/use-profile';
import { SettingsSection } from '@/features/settings/settings-section';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, todayIn } from '@/shared/lib/dates';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CalendarCopy = Parameters<typeof FormField>[0] extends { calendar?: infer C }
  ? NonNullable<C> extends { labels: infer L }
    ? L
    : never
  : never;

type Field = 'name' | 'email' | 'password' | 'birthDate';

const draftOf = (user: User) => ({
  name: user.display_name,
  email: user.email,
  birthDate: user.birth_date ?? '',
  password: '',
});

/** The email change waiting for its link, with the way to drop it. */
function PendingEmail({ email }: { email: string }) {
  const { t } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const cancel = useCancelEmailChange();
  return (
    <Banner
      tone="info"
      title={t('email.pendingTitle')}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={X}
          {...(cancel.isPending
            ? busy(true, t('edit.saving'))
            : online
              ? {}
              : { disabled: true as const, disabledReason: t('common:onlineOnly') })}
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

/** My profile (flow 04), the same modal from Settings and from the avatar of the header. */
export function ProfileSection({
  onClose,
  startEditing = false,
}: {
  onClose: () => void;
  startEditing?: boolean;
}) {
  const me = useMe();
  return me.data ? <Profile user={me.data} onClose={onClose} startEditing={startEditing} /> : null;
}

function Profile({
  onClose,
  startEditing,
  user,
}: {
  onClose: () => void;
  startEditing: boolean;
  user: User;
}) {
  const { t, i18n } = useTranslation(['settings', 'onboarding', 'auth', 'common']);
  const copy = useFieldCopy();
  const save = useSaveProfile();
  const photo = usePhotoDraft();
  const [draft, setDraft] = useState(() => draftOf(user));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<{ title: string; body: string }>();
  const [conflict, setConflict] = useState(false);

  const today = todayIn(user.timezone);
  const savedAge = user.birth_date ? ageOn(user.birth_date, today) : null;
  const name = draft.name.trim();
  const email = draft.email.trim();
  const newEmail = email.toLowerCase() !== user.email.toLowerCase();
  const newName = name !== user.display_name;
  const newBirthDate = draft.birthDate !== (user.birth_date ?? '');
  const dirty = newName || newEmail || newBirthDate || photo.blob !== undefined;
  const shownPhoto = photo.blob === null ? undefined : (photo.url ?? user.photo_url ?? undefined);

  const change = (field: Field, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const reset = (from: User = user) => {
    setDraft(draftOf(from));
    setErrors({});
    setFailure(undefined);
    setConflict(false);
    photo.reset();
  };

  const birthDateError = () => {
    const age = ageOn(draft.birthDate, today);
    if (age === null || draft.birthDate < '1900-01-01' || draft.birthDate > today)
      return t('onboarding:profile.birthDateRange');
    return age < MINIMUM_AGE ? t('edit.underage') : undefined;
  };
  const check = () => {
    const found: Partial<Record<Field, string>> = {
      name: name ? undefined : t('onboarding:profile.nameRequired'),
      birthDate: newBirthDate ? birthDateError() : undefined,
      email: newEmail && !EMAIL.test(email) ? t('auth:errors.emailInvalid') : undefined,
      password:
        newEmail && user.has_password && !draft.password
          ? t('auth:errors.passwordRequired')
          : undefined,
    };
    setErrors(found);
    return Object.values(found).every((message) => !message);
  };

  const onFailure = (error: ProfilePartFailed) => {
    const { cause, part, savedOthers } = error;
    // What an earlier request saved is not sent again.
    if (savedOthers && part === 'email') photo.reset();
    if (isApiError(cause)) {
      if (cause.code === 'stale_update') {
        setConflict(true);
        return;
      }
      if (part === 'password' && cause.status === 400) {
        setErrors({ password: t('edit.wrongPassword') });
        return;
      }
      if (cause.code === 'age_below_minimum') {
        setErrors({ birthDate: t('edit.underage') });
        return;
      }
      const fields = {
        name: cause.fieldErrors.display_name?.[0]?.message,
        birthDate: cause.fieldErrors.birth_date?.[0]?.message,
        email: cause.fieldErrors.email?.[0]?.message,
      };
      if (Object.values(fields).some(Boolean)) setErrors(fields);
    }
    const title = t(
      part === 'photo'
        ? 'photo.failedTitle'
        : part === 'details'
          ? 'edit.detailsFailedTitle'
          : 'email.failedTitle',
    );
    const reason =
      isApiError(cause) && cause.code === 'reauthentication_required'
        ? t(user.has_password ? 'email.passwordAgain' : 'email.googleAgain')
        : describeError(cause);
    setFailure({ title, body: savedOthers ? `${reason} ${t('edit.othersSaved')}` : reason });
  };

  const onSave = (done: () => void) => {
    setFailure(undefined);
    setConflict(false);
    if (!check()) return;
    save.mutate(
      {
        details:
          newName || newBirthDate
            ? {
                ...(newName ? { display_name: name } : {}),
                ...(newBirthDate ? { birth_date: draft.birthDate } : {}),
                updated_at: user.updated_at,
              }
            : undefined,
        photo: photo.blob,
        email: newEmail ? email : undefined,
        password: newEmail && user.has_password ? draft.password : undefined,
      },
      {
        onSuccess: () => {
          toast(newEmail ? t('email.sent', { email }) : t('edit.profileSaved'));
          done();
        },
        onError: (error) => {
          if (error instanceof ProfilePartFailed) onFailure(error);
        },
      },
    );
  };

  const me = useMe();
  const reading = photo.reading
    ? { loading: true as const, loadingReason: t('photo.reading') }
    : { loading: false as const };
  const age = ageOn(draft.birthDate, today);
  return (
    <SettingsSection
      title={t('common:nav.profile')}
      description={t('photo.pageHelp')}
      startEditing={startEditing}
      onClose={onClose}
      media={
        <Stack align="center">
          <Avatar name={shownName(user)} src={user.photo_url ?? undefined} size="lg" />
        </Stack>
      }
      facts={[
        {
          label: t('onboarding:profile.name'),
          value: user.display_name || t('edit.notSet'),
        },
        { label: t('onboarding:profile.email'), value: user.email },
        {
          label: t('onboarding:profile.birthDate'),
          value: user.birth_date
            ? `${formatLocalDate(user.birth_date, i18n.language, { dateStyle: 'long' })}${
                savedAge === null ? '' : ` · ${t('onboarding:profile.age', { count: savedAge })}`
              }`
            : t('edit.notSet'),
        },
      ]}
      viewBanner={user.pending_email ? <PendingEmail email={user.pending_email} /> : null}
      banner={
        failure ? (
          <Banner
            tone="error"
            title={failure.title}
            action={null}
            dismissLabel={t('edit.dismiss')}
            onDismiss={() => setFailure(undefined)}
          >
            {failure.body}
          </Banner>
        ) : null
      }
      form={{
        title: t('edit.profileTitle'),
        dirty,
        saving: save.isPending,
        conflict,
        onReload: () => void me.refetch().then(({ data }) => reset(data ?? user)),
        onReset: () => reset(),
        onSave,
        children: (
          <>
            <PhotoField
              label={t('photo.label')}
              name={shownName(user)}
              photo={shownPhoto}
              chooseLabel={shownPhoto ? t('photo.change') : t('photo.add')}
              removeLabel={t('photo.remove')}
              help={t('photo.help')}
              error={photo.unreadable ? t('photo.unreadable') : undefined}
              onChoose={photo.choose}
              onRemove={shownPhoto ? () => photo.remove(Boolean(user.photo_url)) : undefined}
              {...reading}
            />
            <FormField
              label={t('onboarding:profile.name')}
              placeholder={t('onboarding:profile.namePlaceholder')}
              helper={t('onboarding:profile.nameHelper')}
              autoComplete="name"
              required
              maxLength={NAME_MAX_LENGTH}
              counterLabel={copy.counterLabel}
              errorMessages={{ valueMissing: t('onboarding:profile.nameRequired') }}
              error={errors.name}
              value={draft.name}
              onChange={(event) => change('name', event.target.value)}
            />
            <FormField
              type="date"
              calendar={{
                labels: t('onboarding:profile.calendar', { returnObjects: true }) as CalendarCopy,
                locale: i18n.language,
                today,
                weekStartDay: user.week_start_day,
              }}
              label={t('onboarding:profile.birthDate')}
              helper={
                age !== null && age >= MINIMUM_AGE && draft.birthDate >= '1900-01-01'
                  ? t('onboarding:profile.age', { count: age })
                  : t('onboarding:profile.birthDateHelper')
              }
              placeholder={t('onboarding:profile.birthDatePlaceholder')}
              autoComplete="bday"
              required
              min="1900-01-01"
              max={today}
              outOfRangeReason={t('onboarding:profile.birthDateRange')}
              errorMessages={{
                valueMissing: t('onboarding:profile.birthDateRequired'),
                rangeUnderflow: t('onboarding:profile.birthDateRange'),
                rangeOverflow: t('onboarding:profile.birthDateRange'),
              }}
              error={errors.birthDate}
              value={draft.birthDate}
              onChange={(event) => change('birthDate', event.target.value)}
            />
            <FormField
              type="email"
              label={t('onboarding:profile.email')}
              helper={t(newEmail ? 'email.help' : 'email.changeHelper')}
              placeholder={t('email.placeholder')}
              autoComplete="email"
              required
              maxLength={EMAIL_MAX_LENGTH}
              errorMessages={copy.emailMessages}
              error={errors.email}
              value={draft.email}
              onChange={(event) => change('email', event.target.value)}
            />
            {newEmail && user.has_password ? (
              <FormField
                type="password"
                label={t('edit.currentPassword')}
                revealLabel={t('auth:login.showPassword')}
                helper={t('email.passwordHelper')}
                placeholder={t('auth:login.passwordPlaceholder')}
                autoComplete="current-password"
                required
                maxLength={PASSWORD_MAX_LENGTH}
                errorMessages={copy.passwordMessages}
                error={errors.password}
                value={draft.password}
                onChange={(event) => change('password', event.target.value)}
              />
            ) : null}
            {user.has_password || !(newEmail || startEditing) ? null : (
              <ProviderButton
                provider="google"
                type="button"
                onClick={() => void startGoogleSignIn(`/settings/profile?${EMAIL_PARAM}=1`)}
              >
                {t('privacy.delete.google')}
              </ProviderButton>
            )}
          </>
        ),
      }}
    />
  );
}
