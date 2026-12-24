import {
  CheckboxGroup,
  FormField,
  ListRow,
  ListSection,
  PasswordRequirements,
  RadioCardGroup,
  ScaleField,
  Stack,
  SummaryCard,
  Text,
} from '@mikairo/ui';
import {
  Cake,
  Clock,
  Compass,
  Gauge,
  KeyRound,
  Lightbulb,
  Mail,
  NotebookPen,
  Target,
  Timer,
  TriangleAlert,
  User as UserIcon,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { NAME_MAX_LENGTH, PASSWORD_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { passwordRules } from '@/features/auth/schemas';
import { localizedName } from '@/features/categories/use-life-tree';
import { ageOn, MINIMUM_AGE, todayIn } from '@/features/onboarding/age';
import { type ChoiceField, choiceSteps } from '@/features/onboarding/choice-steps';
import { startingPlan } from '@/features/onboarding/starting-plan';
import {
  type OnboardingAnswers,
  useLifeAreas,
  useOnboardingAnswers,
  useUpdateAnswers,
} from '@/features/onboarding/use-onboarding';
import { SettingSheet } from '@/features/settings/settings-sheet';
import { useSaveMe } from '@/features/settings/use-save-me';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import { formatLocalDate } from '@/shared/lib/dates';
import { toast } from '@mikairo/ui';

type CalendarCopy = Parameters<typeof FormField>[0] extends { calendar?: infer C }
  ? NonNullable<C> extends { labels: infer L }
    ? L
    : never
  : never;

type ProfileField = 'name' | 'birthDate' | 'password';

/**
 * allauth's password change: the current password with the new one, or the new one alone for a
 * Google-only account. `has_password` turns true, so `/me` is read again.
 */
function useChangePassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ password, current }: { password: string; current?: string }) =>
      allauth('POST', '/auth/browser/v1/account/password/change', {
        new_password: password,
        ...(current ? { current_password: current } : {}),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.me.detail() }),
  });
}

/** Settings › Profile (flow 04): name, read-only email, birth date with the age, and password. */
export function ProfileSection({ user }: { user: User }) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const [open, setOpen] = useState<ProfileField | null>(null);
  const today = todayIn(user.timezone);
  const age = user.birth_date ? ageOn(user.birth_date, today) : null;
  const close = () => setOpen(null);
  return (
    <>
      <ListSection title={t('sections.profile')}>
        <ListRow
          as="li"
          divider
          icon={UserIcon}
          title={t('onboarding:profile.name')}
          value={user.display_name}
          control="chevron"
          onClick={() => setOpen('name')}
        />
        <ListRow
          as="li"
          divider
          icon={Mail}
          title={t('onboarding:profile.email')}
          description={t('edit.emailReadOnly')}
          value={user.email}
        />
        <ListRow
          as="li"
          divider
          icon={Cake}
          title={t('onboarding:profile.birthDate')}
          value={
            user.birth_date
              ? `${formatLocalDate(user.birth_date, i18n.language, { dateStyle: 'medium' })}${
                  age !== null ? ` · ${t('onboarding:profile.age', { count: age })}` : ''
                }`
              : t('edit.notSet')
          }
          control="chevron"
          onClick={() => setOpen('birthDate')}
        />
        <ListRow
          as="li"
          divider
          icon={KeyRound}
          title={t('profile.password')}
          description={user.has_password ? undefined : t('edit.passwordGoogleOnly')}
          value={user.has_password ? t('profile.change') : t('edit.passwordCreate')}
          control="chevron"
          onClick={() => setOpen('password')}
        />
      </ListSection>
      <NameSheet user={user} open={open === 'name'} onClose={close} />
      <BirthDateSheet user={user} open={open === 'birthDate'} onClose={close} />
      <PasswordSheet user={user} open={open === 'password'} onClose={close} />
    </>
  );
}

interface SheetProps {
  onClose: () => void;
  open: boolean;
  user: User;
}

function NameSheet({ user, open, onClose }: SheetProps) {
  const { t } = useTranslation(['settings', 'onboarding']);
  const copy = useFieldCopy();
  const me = useSaveMe(user);
  const [name, setName] = useState(user.display_name);
  const trimmed = name.trim();
  const close = () => {
    me.reset();
    setName(user.display_name);
    onClose();
  };
  return (
    <SettingSheet
      open={open}
      title={t('onboarding:profile.name')}
      description={t('onboarding:profile.nameHelper')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={
        trimmed.length === 0
          ? t('onboarding:profile.nameRequired')
          : trimmed === user.display_name
            ? t('edit.unchanged')
            : undefined
      }
      onClose={close}
      onSave={() => me.save({ display_name: trimmed }, close)}
    >
      <FormField
        label={t('onboarding:profile.name')}
        placeholder={t('onboarding:profile.namePlaceholder')}
        helper={t('onboarding:profile.nameHelper')}
        autoComplete="name"
        required
        maxLength={NAME_MAX_LENGTH}
        counterLabel={copy.counterLabel}
        errorMessages={{ valueMissing: t('onboarding:profile.nameRequired') }}
        error={me.error?.message}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </SettingSheet>
  );
}

function BirthDateSheet({ user, open, onClose }: SheetProps) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const me = useSaveMe(user);
  const [birthDate, setBirthDate] = useState(user.birth_date ?? '');
  const today = todayIn(user.timezone);
  const age = ageOn(birthDate, today);
  const inRange = birthDate >= '1900-01-01' && birthDate <= today;
  const close = () => {
    me.reset();
    setBirthDate(user.birth_date ?? '');
    onClose();
  };
  const error =
    me.error?.code === 'age_below_minimum' ? t('edit.underage') : (me.error?.message ?? undefined);
  return (
    <SettingSheet
      open={open}
      title={t('onboarding:profile.birthDate')}
      description={t('onboarding:profile.birthDateHelper')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={
        age === null || !inRange
          ? t('onboarding:profile.birthDateRange')
          : age < MINIMUM_AGE
            ? t('edit.underage')
            : birthDate === user.birth_date
              ? t('edit.unchanged')
              : undefined
      }
      onClose={close}
      onSave={() => me.save({ birth_date: birthDate }, close)}
    >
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
          age !== null && inRange && age >= MINIMUM_AGE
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
        error={error}
        value={birthDate}
        onChange={(event) => setBirthDate(event.target.value)}
      />
    </SettingSheet>
  );
}

/**
 * The password: the current one and a new one (SR-3); a Google-only account sets its first one
 * without it. allauth keeps this session and ends every other one (SR-8, decision 7).
 */
function PasswordSheet({ user, open, onClose }: SheetProps) {
  const { t } = useTranslation(['settings', 'auth']);
  const copy = useFieldCopy();
  const setPassword = useChangePassword();
  const [current, setCurrent] = useState('');
  const [password, setPasswordValue] = useState('');
  const [repeat, setRepeat] = useState('');
  const [wrongCurrent, setWrongCurrent] = useState(false);
  const strong = passwordRules.length(password) && passwordRules.notEmail(password, user.email);
  const matches = repeat.length > 0 && repeat === password;
  const status = (met: boolean) => (met ? 'met' : 'pending');
  const close = () => {
    setCurrent('');
    setPasswordValue('');
    setRepeat('');
    setWrongCurrent(false);
    setPassword.reset();
    onClose();
  };
  const save = () => {
    setWrongCurrent(false);
    setPassword.mutate(
      { password, current: user.has_password ? current : undefined },
      {
        onSuccess: () => {
          toast(t('edit.passwordChanged'));
          close();
        },
        onError: (error) => {
          if (isApiError(error) && error.status === 400) setWrongCurrent(true);
        },
      },
    );
  };
  return (
    <SettingSheet
      open={open}
      title={user.has_password ? t('edit.passwordChange') : t('edit.passwordCreate')}
      description={t('edit.passwordHelp')}
      saving={setPassword.isPending}
      invalidReason={
        (user.has_password && current.length === 0) || !strong || !matches
          ? t('edit.passwordIncomplete')
          : undefined
      }
      onClose={close}
      onSave={save}
    >
      <Stack gap={5}>
        {user.has_password && (
          <FormField
            type="password"
            label={t('edit.currentPassword')}
            revealLabel={t('auth:login.showPassword')}
            helper={t('auth:login.passwordHelper')}
            placeholder={t('auth:login.passwordPlaceholder')}
            autoComplete="current-password"
            required
            maxLength={PASSWORD_MAX_LENGTH}
            errorMessages={copy.passwordMessages}
            error={wrongCurrent ? t('edit.wrongPassword') : undefined}
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        )}
        <Stack gap={3}>
          <FormField
            type="password"
            label={t('edit.newPassword')}
            revealLabel={t('auth:login.showPassword')}
            helper={t('auth:register.passwordHelper')}
            placeholder={t('auth:register.passwordPlaceholder')}
            autoComplete="new-password"
            required
            maxLength={PASSWORD_MAX_LENGTH}
            errorMessages={copy.passwordMessages}
            value={password}
            onChange={(event) => setPasswordValue(event.target.value)}
          />
          <PasswordRequirements
            statusLabels={{
              met: t('auth:ui.ruleMet'),
              pending: t('auth:ui.rulePending'),
              failed: t('auth:ui.ruleFailed'),
            }}
            requirements={[
              {
                id: 'length',
                label: t('auth:register.rules.length'),
                status: status(passwordRules.length(password)),
              },
              {
                id: 'notEmail',
                label: t('auth:register.rules.notEmail'),
                status: status(password.length > 0 && passwordRules.notEmail(password, user.email)),
              },
            ]}
          />
        </Stack>
        <FormField
          type="password"
          label={t('auth:reset.repeat')}
          revealLabel={t('auth:login.showPassword')}
          helper={t('auth:register.repeatHelper')}
          placeholder={t('auth:register.repeatPlaceholder')}
          autoComplete="new-password"
          required
          maxLength={PASSWORD_MAX_LENGTH}
          errorMessages={copy.passwordMessages}
          error={repeat.length > 0 && !matches ? t('auth:errors.passwordMismatch') : undefined}
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
        />
      </Stack>
    </SettingSheet>
  );
}

type AnswerField = ChoiceField | 'focus_areas' | 'experience_level';

const answerIcons = {
  intent: Compass,
  focus_areas: Target,
  experience_level: Gauge,
  main_obstacle: TriangleAlert,
  daily_minutes: Clock,
  current_tracking: NotebookPen,
} as const;

const answerOrder: AnswerField[] = [
  'intent',
  'focus_areas',
  'experience_level',
  'main_obstacle',
  'daily_minutes',
  'current_tracking',
];

/**
 * The six onboarding answers (flow 04, decision 1), each edited on its own with the control of its
 * onboarding step, and the starting point computed from them on the device. Saving an answer
 * changes the suggestions only; nothing already created changes.
 */
export function AnswersSection({ user }: { user: User }) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const answers = useOnboardingAnswers();
  const areas = useLifeAreas();
  const [open, setOpen] = useState<AnswerField | null>(null);
  if (!answers.data) return null;
  const data = answers.data;
  const areaNames = (keys: readonly string[] | null) =>
    (keys ?? [])
      .map((key) => areas.data?.find((area) => area.key === key))
      .filter((area) => area !== undefined)
      .map((area) => localizedName(area, i18n.language));
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const valueOf = (field: AnswerField): string => {
    if (field === 'focus_areas') {
      const names = areaNames(data.focus_areas);
      return names.length ? list.format(names) : t('edit.notSet');
    }
    if (field === 'experience_level')
      return data.experience_level === null
        ? t('edit.notSet')
        : t('onboarding:experience.value', { value: data.experience_level });
    const value = data[field];
    return value ? t(`onboarding:${choiceSteps[field].copy}.${value}`) : t('edit.notSet');
  };
  return (
    <>
      <ListSection title={t('edit.answersTitle')} footer={t('edit.answersHelp')}>
        {answerOrder.map((field) => (
          <ListRow
            key={field}
            as="li"
            divider
            icon={answerIcons[field]}
            title={t(`edit.answers.${field}`)}
            value={valueOf(field)}
            control="chevron"
            onClick={() => setOpen(field)}
          />
        ))}
      </ListSection>
      <StartingPoint answers={data} names={areaNames} />
      {open && (
        <AnswerSheet
          key={open}
          field={open}
          answers={data}
          onClose={() => setOpen(null)}
          user={user}
        />
      )}
    </>
  );
}

function AnswerSheet({
  answers,
  field,
  onClose,
}: {
  answers: OnboardingAnswers;
  field: AnswerField;
  onClose: () => void;
  user: User;
}) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const update = useUpdateAnswers();
  const areas = useLifeAreas();
  const initial =
    field === 'focus_areas'
      ? (answers.focus_areas ?? [])
      : field === 'experience_level'
        ? (answers.experience_level ?? undefined)
        : (answers[field] ?? '');
  const [value, setValue] = useState<string | string[] | number | undefined>(initial);
  const title = t(`edit.answers.${field}`);
  const unchanged = JSON.stringify(value) === JSON.stringify(initial);
  const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
  const save = () => update.mutate({ [field]: value }, { onSuccess: onClose });

  let control;
  if (field === 'focus_areas') {
    control = (
      <CheckboxGroup
        legend={title}
        legendHidden
        name={field}
        max={3}
        value={value as string[]}
        onValueChange={setValue}
        labels={{
          counter: (count, max) => t('onboarding:areas.counter', { count, max }),
          maxReached: t('onboarding:areas.maxReached'),
        }}
        options={(areas.data ?? []).map((area) => ({
          value: area.key,
          label: localizedName(area, i18n.language),
          description: i18n.language.startsWith('en') ? area.description_en : area.description_es,
        }))}
      />
    );
  } else if (field === 'experience_level') {
    control = (
      <ScaleField
        legend={title}
        legendHidden
        name={field}
        required
        min={1}
        max={10}
        columns={5}
        value={value as number | undefined}
        onValueChange={setValue}
        labels={{
          minAnchor: t('onboarding:experience.min'),
          maxAnchor: t('onboarding:experience.max'),
          valueLabel: (number) => t('onboarding:experience.value', { value: number }),
        }}
      />
    );
  } else {
    const config = choiceSteps[field];
    control = (
      <RadioCardGroup
        legend={title}
        legendHidden
        name={field}
        required
        value={value as string}
        onValueChange={setValue}
        options={config.options.map((option) => ({
          value: option,
          label: t(`onboarding:${config.copy}.${option}`),
          description: config.withDescription
            ? t(`onboarding:${config.copy}.${option}Body`)
            : undefined,
        }))}
      />
    );
  }

  return (
    <SettingSheet
      open
      title={title}
      description={t('edit.answerEffect')}
      saving={update.isPending}
      invalidReason={empty ? t('edit.answerRequired') : unchanged ? t('edit.unchanged') : undefined}
      onClose={onClose}
      onSave={save}
    >
      {control}
    </SettingSheet>
  );
}

/** The starting point of `api/docs/product/onboarding.md`, never stored; it follows the answers. */
function StartingPoint({
  answers,
  names,
}: {
  answers: OnboardingAnswers;
  names: (keys: readonly string[] | null) => string[];
}) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const plan = startingPlan(answers);
  if (!plan) return null;
  const areaNames = names(plan.areas);
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  return (
    <Stack as="section" gap={2} aria-labelledby="starting-point">
      <Text as="h2" id="starting-point" variant="eyebrow" tone="muted">
        {t('edit.startingPoint')}
      </Text>
      <Stack gap={3}>
        <SummaryCard
          icon={Gauge}
          title={t('onboarding:plan.levelLabel')}
          value={t(`onboarding:plan.${plan.level}`)}
          detail={t('onboarding:plan.habits', { count: plan.habits })}
        />
        <SummaryCard
          icon={Timer}
          title={t('onboarding:plan.minimumLabel')}
          value={t('onboarding:plan.minimum', plan.minimum)}
          detail={t('onboarding:plan.minimumDetail')}
        />
        <SummaryCard
          icon={Target}
          title={t('onboarding:plan.focusLabel')}
          value={t(`onboarding:plan.${plan.intent}`)}
          detail={areaNames.length ? list.format(areaNames) : undefined}
        />
        <SummaryCard
          icon={Lightbulb}
          title={t('onboarding:plan.tipLabel')}
          value={t(`onboarding:plan.${plan.tip}`)}
          detail={t(`onboarding:plan.${plan.tip}Detail`)}
        />
      </Stack>
    </Stack>
  );
}
