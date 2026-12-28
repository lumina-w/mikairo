import {
  Banner,
  Button,
  CheckboxGroup,
  FeatureList,
  FormField,
  InterstitialTemplate,
  PasswordRequirements,
  RadioCardGroup,
  ScaleField,
  SegmentedControl,
  SelectField,
  Stack,
  SummaryCard,
  Tabs,
  Text,
} from '@mikairo/ui';
import {
  ArrowRight as ArrowRightIcon,
  CalendarDays,
  CalendarPlus,
  Gauge,
  Lightbulb,
  LineChart,
  LogOut,
  Target,
  Timer,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  isFromGoogle,
  type User,
  type UserUpdate,
  useMe,
  useUpdateMe,
} from '@/features/account/use-me';
import { DeleteAccountSheet } from '@/features/privacy/delete-account-sheet';
import { passwordRules } from '@/features/auth/schemas';
import {
  busy,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  useFieldCopy,
} from '@/features/auth/field-copy';
import { useLogout } from '@/features/auth/use-auth';
import { localizedName } from '@/features/categories/use-life-tree';
import { useConnectGoogleCalendar } from '@/features/integrations/use-calendar';
import { ageOn, latestAdultBirthDate, MINIMUM_AGE, todayIn } from '@/features/onboarding/age';
import { startingPlan } from '@/features/onboarding/starting-plan';
import { StepFrame } from '@/features/onboarding/step-frame';
import {
  nextStep,
  readDeviceProgress,
  writeDeviceProgress,
  type DeviceProgress,
  type StepId,
} from '@/features/onboarding/steps';
import { type ChoiceField, choiceSteps } from '@/features/onboarding/choice-steps';
import {
  type OnboardingAnswers,
  type OnboardingAnswersUpdate,
  useLifeAreas,
  useSetPassword,
  useUpdateAnswers,
} from '@/features/onboarding/use-onboarding';
import { isApiError } from '@/shared/api/problem';
import { env } from '@/app/env/env';
import { deviceTimeZone, type WeekStartDay } from '@/shared/lib/dates';

type CalendarCopy = {
  chooseMonth: string;
  chooseYear: string;
  nextMonth: string;
  nextYear: string;
  nextYears: string;
  open: string;
  previousMonth: string;
  previousYear: string;
  previousYears: string;
};

export interface StepProps {
  answers: OnboardingAnswers;
  user: User;
}

/** Moves to the step after `step`, skipping the password step of an account that has one. */
function useGoNext(step: StepId, user: User) {
  const navigate = useNavigate();
  return () => void navigate(`/welcome/${nextStep(step, user.has_password)}`);
}

type LockedProps =
  { readOnly: true; readOnlyReason: string } | { readOnly?: false; readOnlyReason?: never };

/** Makes a field read only with its reason, or leaves it as it is. */
function lockedProps(locked: boolean, reason: string): LockedProps {
  return locked ? { readOnly: true, readOnlyReason: reason } : {};
}

/** Marks a step the server cannot check as seen. */
function markSeen(user: User, step: keyof DeviceProgress) {
  writeDeviceProgress(user.id, { ...readDeviceProgress(user.id), [step]: true });
}

/**
 * Step 1: name, the read-only email and the birth date with the age next to it (R31). What Google
 * gave is read only too; Settings can change it later.
 */
export function ProfileStep({ user, onUnderage }: StepProps & { onUnderage: () => void }) {
  const { t, i18n } = useTranslation(['onboarding', 'auth']);
  const copy = useFieldCopy();
  const update = useUpdateMe();
  const goNext = useGoNext('profile', user);
  const nameLocked = isFromGoogle(user, 'display_name');
  const birthDateLocked = isFromGoogle(user, 'birth_date');
  const [typedName, setName] = useState(user.display_name);
  const [typedBirthDate, setBirthDate] = useState(user.birth_date ?? '');
  const name = nameLocked ? user.display_name : typedName;
  const birthDate = birthDateLocked ? (user.birth_date ?? '') : typedBirthDate;
  const [serverError, setServerError] = useState<{ name?: string; birth?: string }>({});
  const today = todayIn(user.timezone);
  const age = ageOn(birthDate, today);
  const latestBirthDate = latestAdultBirthDate(today);
  const inRange = birthDate >= '1900-01-01' && birthDate <= today;
  const underage = age !== null && inRange && age < MINIMUM_AGE;
  const valid =
    name.trim().length > 0 && user.email.length > 0 && age !== null && inRange && !underage;

  const save = () => {
    setServerError({});
    const done = () => {
      markSeen(user, 'profile');
      goNext();
    };
    const changes: UserUpdate = {
      ...(nameLocked ? {} : { display_name: name.trim() }),
      ...(birthDateLocked ? {} : { birth_date: birthDate }),
    };
    if (Object.keys(changes).length === 0) {
      done();
      return;
    }
    update.mutate(changes, {
      onSuccess: done,
      onError: (error) => {
        if (isApiError(error) && error.code === 'age_below_minimum') onUnderage();
        else if (isApiError(error) && error.status === 400)
          setServerError({
            name: error.fieldErrors.display_name?.[0]?.message,
            birth: error.fieldErrors.birth_date?.[0]?.message,
          });
      },
    });
  };
  const failed = update.isError && !serverError.name && !serverError.birth;
  return (
    <StepFrame
      step="profile"
      hasPassword={user.has_password}
      title={t('profile.title')}
      subtitle={t('profile.subtitle')}
      valid={valid}
      invalidReason={
        underage
          ? t('profile.underage')
          : name.trim().length === 0
            ? t('profile.nameRequired')
            : birthDate === ''
              ? t('profile.birthDateRequired')
              : undefined
      }
      saving={update.isPending}
      failed={failed}
      onContinue={save}
    >
      <Stack gap={5}>
        <FormField
          label={t('profile.name')}
          helper={t('profile.nameHelper')}
          placeholder={t('profile.namePlaceholder')}
          autoComplete="name"
          required
          maxLength={NAME_MAX_LENGTH}
          counterLabel={copy.counterLabel}
          errorMessages={{ valueMissing: t('profile.nameRequired') }}
          error={serverError.name}
          {...lockedProps(nameLocked, t('fromGoogle'))}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <FormField
          type="email"
          label={t('profile.email')}
          helper={t('profile.emailHelper')}
          placeholder={user.email}
          maxLength={EMAIL_MAX_LENGTH}
          errorMessages={copy.emailMessages}
          required
          readOnly
          readOnlyReason={t('profile.emailReadOnly')}
          value={user.email}
        />
        <FormField
          type="date"
          calendar={{
            labels: t('profile.calendar', { returnObjects: true }) as CalendarCopy,
            locale: i18n.language,
            today,
            weekStartDay: user.week_start_day,
          }}
          label={t('profile.birthDate')}
          helper={
            age !== null && inRange && age >= MINIMUM_AGE
              ? t('profile.age', { count: age })
              : t('profile.birthDateHelper')
          }
          placeholder={t('profile.birthDatePlaceholder')}
          autoComplete="bday"
          required
          min="1900-01-01"
          max={latestBirthDate}
          outOfRangeReason={t('profile.underage')}
          errorMessages={{
            valueMissing: t('profile.birthDateRequired'),
            rangeUnderflow: t('profile.birthDateRange'),
            rangeOverflow: t('profile.underage'),
          }}
          error={serverError.birth ?? (underage ? t('profile.underage') : undefined)}
          {...lockedProps(birthDateLocked, t('fromGoogle'))}
          value={birthDate}
          onChange={(event) => setBirthDate(event.target.value)}
        />
      </Stack>
    </StepFrame>
  );
}

/** Step 2, Google accounts only: the first password, with the sign-up checklist. */
export function PasswordStep({ user }: StepProps) {
  const { t } = useTranslation(['onboarding', 'auth']);
  const copy = useFieldCopy();
  const setPassword = useSetPassword();
  const goNext = useGoNext('password', { ...user, has_password: true });
  const [password, setPasswordValue] = useState('');
  const [repeat, setRepeat] = useState('');
  const strong = passwordRules.length(password) && passwordRules.notEmail(password, user.email);
  const matches = repeat.length > 0 && repeat === password;
  const status = (met: boolean) => (met ? 'met' : 'pending');
  return (
    <StepFrame
      step="password"
      hasPassword={user.has_password}
      title={t('password.title')}
      subtitle={t('password.subtitle')}
      valid={strong && matches}
      saving={setPassword.isPending}
      failed={setPassword.isError}
      onContinue={() => setPassword.mutate(password, { onSuccess: goNext })}
    >
      <Stack gap={5}>
        <Stack gap={3}>
          <FormField
            type="password"
            label={t('auth:login.password')}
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
    </StepFrame>
  );
}

/** IANA zones the browser knows, with the detected one first. */
function timeZoneOptions(detected: string) {
  const zones =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [detected];
  return [detected, ...zones.filter((zone) => zone !== detected)].map((zone) => ({
    value: zone,
    label: zone.replaceAll('_', ' '),
  }));
}

/** Step 3: language, timezone and week start, prefilled from the device. */
export function PreferencesStep({ user }: StepProps) {
  const { t, i18n } = useTranslation('onboarding');
  const update = useUpdateMe();
  const goNext = useGoNext('preferences', user);
  const detected = deviceTimeZone();
  // The language on screen, so the option marked is always the one the person is reading.
  const locale = i18n.language === 'en' ? 'en' : 'es';
  const [timezone, setTimezone] = useState(user.timezone || detected);
  const [weekStart, setWeekStart] = useState<WeekStartDay>(user.week_start_day as WeekStartDay);
  const zones = useMemo(() => timeZoneOptions(detected), [detected]);
  const save = () =>
    update.mutate(
      { locale, timezone, week_start_day: weekStart },
      {
        onSuccess: () => {
          markSeen(user, 'preferences');
          goNext();
        },
      },
    );
  return (
    <StepFrame
      step="preferences"
      hasPassword={user.has_password}
      title={t('step1.title', { appName: env.appName })}
      subtitle={t('step1.subtitle')}
      saving={update.isPending}
      failed={update.isError}
      onContinue={save}
    >
      <Stack gap={5}>
        <SegmentedControl
          aria-label={t('step1.language')}
          value={locale}
          onValueChange={(value) => void i18n.changeLanguage(value)}
          options={[
            { value: 'es', label: 'Español', lang: 'es' },
            { value: 'en', label: 'English', lang: 'en' },
          ]}
        />
        <SelectField
          label={t('step1.timezone')}
          placeholder={t('step1.timezonePlaceholder')}
          hint={timezone === detected ? t('step1.detected') : undefined}
          value={timezone}
          onValueChange={setTimezone}
          options={zones}
          filterable
          labels={{
            empty: t('step1.zoneEmpty'),
            filter: t('step1.zoneSearch'),
            results: (count) => t('step1.zoneResults', { count }),
          }}
        />
        <SegmentedControl
          aria-label={t('step1.weekStart')}
          value={String(weekStart)}
          onValueChange={(value) => setWeekStart(Number(value) as WeekStartDay)}
          options={[
            { value: '0', label: t('step1.monday') },
            { value: '6', label: t('step1.sunday') },
            { value: '5', label: t('step1.saturday') },
          ]}
        />
      </Stack>
    </StepFrame>
  );
}

/** Steps 4, 7, 8 and 9: one answer out of a few option cards. */
export function ChoiceStep({ answers, field, user }: StepProps & { field: ChoiceField }) {
  const { t } = useTranslation('onboarding');
  const config = choiceSteps[field];
  const update = useUpdateAnswers();
  const goNext = useGoNext(config.step, user);
  const [value, setValue] = useState<string>(answers[field] ?? '');
  const title = t(`${config.copy}.title`);
  return (
    <StepFrame
      step={config.step}
      hasPassword={user.has_password}
      title={title}
      subtitle={t(`${config.copy}.subtitle`)}
      valid={value !== ''}
      saving={update.isPending}
      failed={update.isError}
      onContinue={() => update.mutate({ [field]: value }, { onSuccess: goNext })}
    >
      <RadioCardGroup
        legend={title}
        legendHidden
        name={field}
        required
        value={value}
        onValueChange={setValue}
        options={config.options.map((option) => ({
          value: option,
          label: t(`${config.copy}.${option}`),
          description: config.withDescription ? t(`${config.copy}.${option}Body`) : undefined,
        }))}
      />
    </StepFrame>
  );
}

const MAX_AREAS = 3;
/** Areas per tab of step 5: eight with their descriptions fit 360x640 three at a time. */
const AREAS_PER_TAB = 3;

/** Step 5: one to three of the eight life areas, split in tabs that share one choice. */
export function AreasStep({ answers, user }: StepProps) {
  const { t, i18n } = useTranslation('onboarding');
  const areas = useLifeAreas();
  const update = useUpdateAnswers();
  const goNext = useGoNext('areas', user);
  const [value, setValue] = useState<string[]>(answers.focus_areas ?? []);
  // Someone who already answered and comes back has seen them all.
  const [answeredBefore] = useState((answers.focus_areas ?? []).length > 0);
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set(['1']));
  const title = t('areas.title');
  const all = areas.data ?? [];
  const tabs = Array.from({ length: Math.ceil(all.length / AREAS_PER_TAB) }, (_, index) => {
    const first = index * AREAS_PER_TAB;
    const shown = all.slice(first, first + AREAS_PER_TAB);
    const shownKeys = new Set<string>(shown.map((area) => area.key));
    const here = value.filter((key) => shownKeys.has(key));
    const elsewhere = value.filter((key) => !shownKeys.has(key));
    return {
      value: String(index + 1),
      label: t('areas.tab', { first: first + 1, last: first + shown.length }),
      mark: here.length > 0 ? t('areas.tabMark', { count: here.length }) : undefined,
      panel: (
        <CheckboxGroup
          legend={title}
          legendHidden
          name="focus_areas"
          max={MAX_AREAS - elsewhere.length}
          value={here}
          onValueChange={(next) => setValue([...elsewhere, ...next])}
          labels={{
            // The counter reads the total and the choice of every tab, not only this one.
            counter: () =>
              t('areas.summary', { total: all.length, count: value.length, max: MAX_AREAS }),
            maxReached: t('areas.maxReached'),
          }}
          options={shown.map((area) => ({
            value: area.key,
            label: localizedName(area, i18n.language),
            description: i18n.language.startsWith('en') ? area.description_en : area.description_es,
          }))}
        />
      ),
    };
  });
  const allSeen = answeredBefore || tabs.every((tab) => seen.has(tab.value));
  return (
    <StepFrame
      step="areas"
      hasPassword={user.has_password}
      title={title}
      subtitle={t('areas.subtitle')}
      valid={allSeen && value.length > 0 && value.length <= MAX_AREAS}
      invalidReason={allSeen ? undefined : t('seeAllTabs')}
      saving={update.isPending}
      failed={update.isError || areas.isError}
      onContinue={() => {
        if (areas.isError) {
          void areas.refetch();
          return;
        }
        update.mutate(
          { focus_areas: value as OnboardingAnswersUpdate['focus_areas'] },
          { onSuccess: goNext },
        );
      }}
    >
      {tabs.length > 0 && (
        <Tabs
          aria-label={t('areas.tabs')}
          invalidLabel={t('areas.tabInvalid')}
          items={tabs}
          onValueChange={(tab) => setSeen((opened) => new Set(opened).add(tab))}
        />
      )}
    </StepFrame>
  );
}

/** Step 6: experience on a 1 to 10 scale, anchored at both ends. */
export function ExperienceStep({ answers, user }: StepProps) {
  const { t } = useTranslation('onboarding');
  const update = useUpdateAnswers();
  const goNext = useGoNext('experience', user);
  const [value, setValue] = useState<number | undefined>(answers.experience_level ?? undefined);
  const title = t('experience.title');
  return (
    <StepFrame
      step="experience"
      hasPassword={user.has_password}
      title={title}
      subtitle={t('experience.subtitle')}
      valid={value !== undefined}
      saving={update.isPending}
      failed={update.isError}
      onContinue={() => update.mutate({ experience_level: value }, { onSuccess: goNext })}
    >
      <ScaleField
        legend={title}
        legendHidden
        name="experience_level"
        required
        min={1}
        max={10}
        columns={5}
        value={value}
        onValueChange={setValue}
        labels={{
          minAnchor: t('experience.min'),
          maxAnchor: t('experience.max'),
          valueLabel: (number) => t('experience.value', { value: number }),
        }}
      />
    </StepFrame>
  );
}

/** Step 10: the starting point, computed on the device from the six answers, in two parts. */
export function PlanStep({ answers, user }: StepProps) {
  const { t, i18n } = useTranslation('onboarding');
  const areas = useLifeAreas();
  const goNext = useGoNext('plan', user);
  const [part, setPart] = useState<1 | 2>(1);
  const plan = startingPlan(answers);
  if (!plan) return null;
  const names = plan.areas
    .map((key) => areas.data?.find((area) => area.key === key))
    .filter((area) => area !== undefined)
    .map((area) => localizedName(area, i18n.language));
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  // Four cards do not fit one screen: where the person starts, then what to focus on.
  return (
    <StepFrame
      step="plan"
      hasPassword={user.has_password}
      title={t('plan.title')}
      subtitle={t('plan.subtitle')}
      subStep={{ current: part, total: 2 }}
      onBack={part === 2 ? () => setPart(1) : undefined}
      onContinue={() => {
        if (part === 1) {
          setPart(2);
          return;
        }
        markSeen(user, 'plan');
        goNext();
      }}
    >
      {part === 1 ? (
        <Stack gap={3}>
          <SummaryCard
            icon={Gauge}
            title={t('plan.levelLabel')}
            value={t(`plan.${plan.level}`)}
            detail={t('plan.habits', { count: plan.habits })}
          />
          <SummaryCard
            icon={Timer}
            title={t('plan.minimumLabel')}
            value={t('plan.minimum', plan.minimum)}
            detail={t('plan.minimumDetail')}
          />
        </Stack>
      ) : (
        <Stack gap={3}>
          <SummaryCard
            icon={Target}
            title={t('plan.focusLabel')}
            value={t(`plan.${plan.intent}`)}
            detail={names.length ? list.format(names) : undefined}
          />
          <SummaryCard
            icon={Lightbulb}
            title={t('plan.tipLabel')}
            value={t(`plan.${plan.tip}`)}
            detail={t(`plan.${plan.tip}Detail`)}
          />
        </Stack>
      )}
    </StepFrame>
  );
}

/**
 * Step 12: the optional calendar. Both answers finish the onboarding first, so the Google
 * redirect comes back to the app; a 422 means a step is still missing and the page sends there.
 */
export function CalendarStep({ user, onIncomplete }: StepProps & { onIncomplete: () => void }) {
  const { t } = useTranslation('onboarding');
  const navigate = useNavigate();
  const update = useUpdateMe();
  const connect = useConnectGoogleCalendar('today', { redirect: false });
  const [choice, setChoice] = useState<'connect' | 'later' | null>(null);
  // The step opens on the benefits, so what is left to see is that it is optional.
  const [allSeen, setAllSeen] = useState(false);
  // Completing the onboarding updates the account optimistically, which sends the page to /today
  // and unmounts this step, so the authorization URL is fetched first and the rest is awaited.
  const finish = async (next: 'connect' | 'later') => {
    setChoice(next);
    try {
      const authorization = next === 'connect' ? await connect.mutateAsync() : undefined;
      await update.mutateAsync({ onboarding_completed: true });
      if (authorization) window.location.assign(authorization.authorization_url);
      else void navigate('/today');
    } catch (error) {
      if (isApiError(error) && error.code === 'onboarding_incomplete') onIncomplete();
    }
  };
  const failed =
    connect.isError ||
    (update.isError &&
      !(isApiError(update.error) && update.error.code === 'onboarding_incomplete'));
  const connecting = connect.isPending || (update.isPending && choice === 'connect');
  const leaving = update.isPending && choice === 'later';
  const blocked = { disabled: true, disabledReason: t('seeAllTabs') } as const;
  return (
    <StepFrame
      step="calendar"
      hasPassword={user.has_password}
      title={t('step3.title')}
      failed={failed}
      valid={allSeen}
      onContinue={() => void finish(choice ?? 'later')}
      actions={
        <Stack gap={3}>
          <Button
            icon={CalendarPlus}
            fullWidth
            onClick={() => void finish('connect')}
            {...(allSeen ? busy(connecting, t('actions.saving')) : blocked)}
          >
            {t('step3.connect')}
          </Button>
          <Button
            variant="secondary"
            icon={ArrowRightIcon}
            fullWidth
            onClick={() => void finish('later')}
            {...(allSeen ? busy(leaving, t('actions.saving')) : blocked)}
          >
            {t('step3.later')}
          </Button>
        </Stack>
      }
    >
      <Tabs
        aria-label={t('step3.tabs.label')}
        onValueChange={(tab) => {
          if (tab === 'optional') setAllSeen(true);
        }}
        invalidLabel={t('areas.tabInvalid')}
        items={[
          {
            value: 'benefits',
            label: t('step3.tabs.benefits'),
            panel: (
              <FeatureList
                items={[
                  {
                    icon: CalendarDays,
                    title: t('step3.point1Title'),
                    description: t('step3.point1Body'),
                  },
                  {
                    icon: Timer,
                    title: t('step3.point2Title'),
                    description: t('step3.point2Body'),
                  },
                  {
                    icon: LineChart,
                    title: t('step3.point3Title'),
                    description: t('step3.point3Body'),
                  },
                ]}
              />
            ),
          },
          {
            value: 'optional',
            label: t('step3.tabs.optional'),
            panel: (
              <Stack gap={4}>
                <Text as="p" tone="muted">
                  {t('step3.subtitle')}
                </Text>
                <Banner tone="info" title={t('step3.noteTitle')} action={null}>
                  {t('step3.note')}
                </Banner>
              </Stack>
            ),
          },
        ]}
      />
    </StepFrame>
  );
}

/** Under 18 (R31): the birth date is not saved and the account can only sign out. */
export function UnderageScreen() {
  const { t } = useTranslation(['onboarding', 'common', 'settings']);
  const navigate = useNavigate();
  const logout = useLogout();
  const me = useMe();
  const [deleting, setDeleting] = useState(false);
  const title = t('underage.title', { appName: env.appName });
  return (
    <>
      <InterstitialTemplate
        mainId="main"
        productName={env.appName}
        tagline={t('common:app.tagline')}
        documentTitle={t('common:pageTitle', { page: title })}
        title={title}
        subtitle={t('underage.subtitle')}
        actions={
          <>
            <Button
              icon={LogOut}
              fullWidth
              onClick={() => logout.mutate(undefined, { onSettled: () => void navigate('/login') })}
              {...busy(logout.isPending, t('underage.signingOut'))}
            >
              {t('underage.signOut')}
            </Button>
            {me.data ? (
              <Button variant="secondary" icon={Trash2} fullWidth onClick={() => setDeleting(true)}>
                {t('settings:privacy.deleteAccount')}
              </Button>
            ) : null}
          </>
        }
      />
      {me.data ? (
        <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} user={me.data} />
      ) : null}
    </>
  );
}
