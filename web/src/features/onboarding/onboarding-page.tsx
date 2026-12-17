import { FeatureList } from '@/shared/ui/molecules/feature-list';
import { FieldLabel } from '@/shared/ui/atoms/field-label';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { PreviewSection } from '@/shared/ui/templates/preview-section';
import { FieldGroup } from '@/shared/ui/molecules/field-group';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { CalendarDays, LineChart, Timer } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import { useCreateCategory } from '@/features/categories/use-categories';
import {
  TITLE_MAX,
  habitFormDefaults,
  toHabitBody,
  type HabitFormValues,
} from '@/features/habits/habit-form-schema';
import {
  previewHabit,
  useHabitFormSchema,
  useUnitLabel,
} from '@/features/habits/habit-form-helpers';
import { HabitRulesFields } from '@/features/habits/habit-rules-fields';
import { useCreateHabit } from '@/features/habits/use-habits';
import { ImportWizard } from '@/features/imports/import-wizard';
import { useConnectGoogleCalendar } from '@/features/integrations/use-calendar';
import { deviceTimeZone, type WeekStartDay } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/atoms/button';
import type { CategoryColor } from '@/shared/ui/atoms/category-dot';
import { Banner } from '@/shared/ui/molecules/banner';
import { ColorPicker } from '@/shared/ui/molecules/color-picker';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { SelectField } from '@/shared/ui/molecules/select-field';
import { TextField } from '@/shared/ui/molecules/text-field';
import { HabitCard } from '@/shared/ui/organisms/habit-card';
import { toast } from '@/shared/ui/organisms/toast-store';
import { OnboardingTemplate } from '@/shared/ui/templates/onboarding-template';

/** IANA zones the browser knows, with the detected one first. */
function timeZoneOptions(detected: string) {
  const zones =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [detected];
  return [detected, ...zones.filter((zone) => zone !== detected)].map((zone) => ({
    value: zone,
    label: zone.replaceAll('_', ' '),
  }));
}

/** Step 1 (3h): language, timezone and week start, saved to the account. */
function StepPreferences() {
  const { t, i18n } = useTranslation(['onboarding', 'habitForm', 'categories', 'auth']);
  const navigate = useNavigate();
  const me = useMe();
  const update = useUpdateMe();
  const detected = deviceTimeZone();
  const [locale, setLocale] = useState<'es' | 'en'>(
    me.data?.locale ?? (i18n.language === 'en' ? 'en' : 'es'),
  );
  const [timezone, setTimezone] = useState(me.data?.timezone ?? detected);
  const [weekStart, setWeekStart] = useState<WeekStartDay>(
    (me.data?.week_start_day ?? 0) as WeekStartDay,
  );
  const zones = useMemo(() => timeZoneOptions(detected), [detected]);

  return (
    <OnboardingTemplate
      step={1}
      title={t('step1.title')}
      subtitle={t('step1.subtitle')}
      skipTo="/welcome/first-habit"
    >
      <StackedForm
        spacing={5}
        noValidate={false}
        onSubmit={(event) => {
          event.preventDefault();
          void update
            .mutateAsync({ locale, timezone, week_start_day: weekStart })
            .then(() => navigate('/welcome/first-habit'));
        }}
      >
        <Stack gap="1.5">
          <FieldLabel id="lang-label">{t('step1.language')}</FieldLabel>
          <SegmentedControl
            label={t('step1.language')}
            value={locale}
            onChange={(value) => {
              setLocale(value);
              void i18n.changeLanguage(value);
            }}
            options={[
              { value: 'es', label: 'Español' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Stack>
        <SelectField
          label={t('step1.timezone')}
          helper={timezone === detected ? t('step1.detected') : undefined}
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          options={zones}
        />
        <Stack gap="1.5">
          <FieldLabel>{t('step1.weekStart')}</FieldLabel>
          <SegmentedControl
            label={t('step1.weekStart')}
            value={String(weekStart)}
            onChange={(value) => setWeekStart(Number(value) as WeekStartDay)}
            options={[
              { value: '0', label: t('step1.monday') },
              { value: '6', label: t('step1.sunday') },
              { value: '5', label: t('step1.saturday') },
            ]}
          />
          <SupportingText size="xs">{t('step1.weekStartHelp')}</SupportingText>
        </Stack>
        {update.isError ? <Banner variant="error">{t('auth:errors.generic')}</Banner> : null}
        <Button type="submit" size={48} fullWidth loading={update.isPending}>
          {t('step1.submit')}
        </Button>
      </StackedForm>
    </OnboardingTemplate>
  );
}

/**
 * Step 2 (3i, 3m): first category and habit with every rule the habit form
 * offers (unit, minimum, target, period, times per period, check-ins per day),
 * free link only, and a live preview card. Reminders and the calendar link
 * are set later from the habit.
 */
function StepFirstHabit() {
  const { t } = useTranslation(['onboarding', 'habitForm', 'categories', 'auth']);
  const navigate = useNavigate();
  const createCategory = useCreateCategory();
  const createHabit = useCreateHabit();
  const schema = useHabitFormSchema();
  const unitLabel = useUnitLabel();
  const [categoryName, setCategoryName] = useState('');
  const [color, setColor] = useState<CategoryColor>('blue');
  const form = useForm<HabitFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: habitFormDefaults,
    shouldFocusError: true,
  });
  const values = useWatch({ control: form.control }) as HabitFormValues;
  const titleError = form.formState.errors.title?.message;
  const busy = createCategory.isPending || createHabit.isPending;

  const onSubmit = form.handleSubmit(async (formValues) => {
    const category = categoryName.trim()
      ? await createCategory.mutateAsync({ name: categoryName.trim(), color })
      : null;
    await createHabit.mutateAsync({
      ...toHabitBody({ ...formValues, category: category?.id ?? '' }),
      keep_logging: true,
    });
    toast.success(t('step2.created'));
    await navigate('/welcome/calendar');
  });

  return (
    <OnboardingTemplate
      step={2}
      title={t('step2.title')}
      subtitle={t('step2.subtitle')}
      skipTo="/welcome/calendar"
    >
      <StackedForm
        spacing={5}
        onSubmit={(event) => {
          void onSubmit(event).catch(() => undefined);
        }}
      >
        <FieldGroup variant="spacious" legend={t('step2.category')}>
          <TextField
            label={t('step2.categoryName')}
            value={categoryName}
            maxLength={40}
            onChange={(event) => setCategoryName(event.target.value)}
          />
          <ColorPicker label={t('categories:color')} value={color} onChange={setColor} />
        </FieldGroup>
        <FieldGroup variant="spacious" legend={t('step2.habit')}>
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <SegmentedControl
                label={t('habitForm:type.label')}
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'positive', label: t('habitForm:type.build') },
                  { value: 'negative', label: t('habitForm:type.quit') },
                ]}
              />
            )}
          />
          <TextField
            label={t('habitForm:title.label')}
            placeholder={t('habitForm:title.placeholder')}
            maxLength={TITLE_MAX}
            showCounter
            value={values.title}
            error={titleError ? t(`habitForm:errors.${titleError}`) : undefined}
            {...form.register('title')}
          />
        </FieldGroup>
        <HabitRulesFields form={form} values={values} />
        <SupportingText size="xs">{t('step2.rulesHelp')}</SupportingText>
        <PreviewSection label={t('step2.preview')}>
          <HabitCard
            habit={previewHabit(values, {
              title: values.title.trim() || t('habitForm:title.placeholder'),
              unitLabel: unitLabel(values.unit),
              category: categoryName.trim() ? { name: categoryName.trim(), color } : null,
            })}
            status="pending"
            detailsHref="#"
            onLog={() => undefined}
          />
        </PreviewSection>
        {createHabit.isError || createCategory.isError ? (
          <Banner variant="error">{t('auth:errors.generic')}</Banner>
        ) : null}
        <Button type="submit" size={48} fullWidth loading={busy}>
          {t('step2.submit')}
        </Button>
        <Button variant="ghost" onClick={() => void navigate('/welcome/first-habit/import')}>
          {t('step2.importCsv')}
        </Button>
      </StackedForm>
    </OnboardingTemplate>
  );
}

/**
 * Step 3 (3k, 3n): optional calendar connection with its three value points.
 * Both ways out finish the onboarding first (`PATCH /me {"onboarding_completed": true}`),
 * so the Google redirect comes back to the app instead of to step 1.
 */
function StepCalendar() {
  const { t } = useTranslation(['onboarding', 'habitForm', 'categories', 'auth']);
  const navigate = useNavigate();
  const connect = useConnectGoogleCalendar();
  const update = useUpdateMe();
  const [choice, setChoice] = useState<'connect' | 'later' | null>(null);
  const finish = (next: 'connect' | 'later') => {
    setChoice(next);
    void update
      .mutateAsync({ onboarding_completed: true })
      .then(() => (next === 'connect' ? connect.mutate() : navigate('/today')))
      .catch(() => undefined);
  };
  const points = [
    { icon: CalendarDays, title: t('step3.point1Title'), body: t('step3.point1Body') },
    { icon: Timer, title: t('step3.point2Title'), body: t('step3.point2Body') },
    { icon: LineChart, title: t('step3.point3Title'), body: t('step3.point3Body') },
  ];
  return (
    <OnboardingTemplate step={3} title={t('step3.title')} subtitle={t('step3.subtitle')}>
      <FeatureList items={points} />
      <Banner variant="info">{t('step3.note')}</Banner>
      {connect.isError ? <Banner variant="error">{t('step3.connectError')}</Banner> : null}
      {update.isError ? <Banner variant="error">{t('auth:errors.generic')}</Banner> : null}
      <Stack gap="3">
        <Button
          size={48}
          fullWidth
          loading={connect.isPending || (update.isPending && choice === 'connect')}
          onClick={() => finish('connect')}
        >
          {t('step3.connect')}
        </Button>
        <Button
          variant="secondary"
          size={48}
          fullWidth
          loading={update.isPending && choice === 'later'}
          onClick={() => finish('later')}
        >
          {t('step3.later')}
        </Button>
      </Stack>
    </OnboardingTemplate>
  );
}

/** Onboarding in three steps, each with a named path; any step can be skipped. */
export function OnboardingPage() {
  const { step } = useParams();
  if (step === 'preferences') return <StepPreferences />;
  if (step === 'first-habit') return <StepFirstHabit />;
  if (step === 'calendar') return <StepCalendar />;
  return <Navigate to="/welcome/preferences" replace />;
}

/** Step 2 alternative (3j): import habits from CSV. */
export function OnboardingImportPage() {
  const { t } = useTranslation(['onboarding', 'habitForm', 'categories', 'auth']);
  const navigate = useNavigate();
  return (
    <OnboardingTemplate
      step={2}
      title={t('csv.title')}
      subtitle={t('csv.subtitle')}
      skipTo="/welcome/calendar"
    >
      <ImportWizard onDone={() => void navigate('/welcome/calendar')} />
    </OnboardingTemplate>
  );
}
