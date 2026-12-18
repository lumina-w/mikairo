import { AppLink } from '@/shared/ui/molecules/app-link';
import { RadioGroup } from '@/shared/ui/molecules/radio-group';
import { InlineError } from '@/shared/ui/atoms/inline-error';
import { CardGrid } from '@/shared/ui/templates/card-grid';
import { FieldLabel } from '@/shared/ui/atoms/field-label';
import { Inline } from '@/shared/ui/atoms/inline';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { PreviewSection } from '@/shared/ui/templates/preview-section';
import { FieldGroup } from '@/shared/ui/molecules/field-group';
import { GridForm } from '@/shared/ui/molecules/grid-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { CategoryFormDialog } from '@/features/categories/category-form-dialog';
import { useCategories } from '@/features/categories/use-categories';
import { useCalendarIntegration, useCalendarSeries } from '@/features/integrations/use-calendar';
import { useEnums } from '@/shared/api/enums';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { parseDecimal } from '@/shared/lib/decimal';
import { formatNumber, unitSymbolKey } from '@/shared/lib/format';
import { Button, IconButton } from '@/shared/ui/atoms/button';
import { TimeField } from '@/shared/ui/molecules/time-field';
import { Banner } from '@/shared/ui/molecules/banner';
import { FormSection } from '@/shared/ui/molecules/form-section';
import { DayPicker } from '@/shared/ui/molecules/day-picker';
import { NumberWithUnit } from '@/shared/ui/molecules/number-with-unit';
import { RadioCard } from '@/shared/ui/molecules/radio-card';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { SelectField } from '@/shared/ui/molecules/select-field';
import { Stepper } from '@/shared/ui/molecules/stepper';
import { TextAreaField, TextField } from '@/shared/ui/molecules/text-field';
import { AddTimeChip, TimeChip } from '@/shared/ui/molecules/time-chip';
import { HabitCard } from '@/shared/ui/organisms/habit-card';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { toast } from '@/shared/ui/organisms/toast-store';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { Page } from '@/shared/ui/templates/page';
import {
  DEFAULT_LIMITS,
  TITLE_MAX,
  fromHabit,
  habitFormDefaults,
  isValidQuickAdd,
  makeHabitFormSchema,
  toHabitBody,
  usesCheckinLabels,
  usesQuickAdds,
  type HabitFormValues,
} from '@/features/habits/habit-form-schema';
import { useCreateHabit, useHabit, useUpdateHabit } from '@/features/habits/use-habits';
import { useReminders, useSaveReminders } from '@/features/habits/use-reminders';
import { permissionState } from '@/features/notifications/local-notifications';

const UNITS = ['times', 'minutes', 'hours', 'liters', 'milliliters', 'grams', 'check'] as const;

/**
 * Create and edit habit (artboards 6a to 6c). Validation on blur and on submit;
 * the save button stays enabled and focuses the first invalid field. Habits
 * are edited online (offline sync protocol: habits are pulled, not pushed).
 */
export function HabitFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const habit = useHabit(id);
  const reminders = useReminders(id);
  if (editing && (habit.isPending || reminders.isPending)) return <PageSkeleton />;
  if (editing && habit.isError) throw habit.error;
  const initial =
    editing && habit.data
      ? fromHabit(
          habit.data,
          (reminders.data ?? []).map((r) => r.local_time.slice(0, 5)),
        )
      : habitFormDefaults;
  return (
    <HabitForm
      key={habit.data?.updated_at ?? 'new'}
      id={id}
      modal={!editing}
      initial={initial}
      updatedAt={habit.data?.updated_at}
    />
  );
}

function HabitForm({
  id,
  modal = false,
  initial,
  updatedAt,
}: {
  id?: string;
  modal?: boolean;
  initial: HabitFormValues;
  updatedAt?: string;
}) {
  const { t, i18n } = useTranslation(['habitForm', 'common', 'categories']);
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const categories = useCategories();
  const calendar = useCalendarIntegration();
  const connected = calendar.data?.connected === true;
  const series = useCalendarSeries(connected);
  const create = useCreateHabit();
  const update = useUpdateHabit();
  const existingReminders = useReminders(id);
  const saveReminders = useSaveReminders();
  const [categoryDialog, setCategoryDialog] = useState(false);
  const [stale, setStale] = useState(false);
  const [newTime, setNewTime] = useState('');
  const [quickText, setQuickText] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const enums = useEnums();
  const labelMax = enums.data?.limits.checkin_label_max ?? DEFAULT_LIMITS.checkinLabelMax;
  const quickAddsMax = enums.data?.limits.quick_adds_max ?? DEFAULT_LIMITS.quickAddsMax;
  const schema = useMemo(
    () => makeHabitFormSchema({ checkinLabelMax: labelMax, quickAddsMax }),
    [labelMax, quickAddsMax],
  );
  const [minText, setMinText] = useState(
    initial.minimum === null ? '' : formatNumber(initial.minimum, i18n.language),
  );
  const [goalText, setGoalText] = useState(
    initial.target === null ? '' : formatNumber(initial.target, i18n.language),
  );

  const form = useForm<HabitFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: initial,
    shouldFocusError: true,
  });
  const { errors, isSubmitting } = form.formState;
  const values = useWatch({ control: form.control }) as HabitFormValues;
  const negative = values.kind === 'negative';
  const unitLabel = (unit: string) => {
    const key = unitSymbolKey[unit as keyof typeof unitSymbolKey];
    return key ? t(`common:units.${key}`) : '';
  };
  const error = (name: keyof HabitFormValues, params: Record<string, unknown> = {}) => {
    const message = errors[name]?.message;
    return message ? t(`errors.${message}`, params) : undefined;
  };
  const labelError = (index: number) => {
    const message = errors.checkin_labels?.[index]?.message;
    return message ? t(`errors.${message}`, { max: labelMax }) : undefined;
  };
  const fmtQuick = (amount: number) =>
    `+${formatNumber(amount, i18n.language)} ${unitLabel(values.unit)}`.trim();
  const addQuick = () => {
    const amount = parseDecimal(quickText, i18n.language);
    if (!isValidQuickAdd(amount)) {
      setQuickError(t('errors.quickAddInvalid'));
      return;
    }
    setQuickError(null);
    setQuickText('');
    if (values.quick_adds.includes(amount) || values.quick_adds.length >= quickAddsMax) return;
    form.setValue(
      'quick_adds',
      [...values.quick_adds, amount].sort((a, b) => a - b),
      { shouldValidate: true },
    );
  };

  useEffect(() => {
    if (negative) form.setValue('unit', 'check');
  }, [negative, form]);

  const categoryOptions = useMemo(
    () => [
      { value: '', label: t('category.none') },
      ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    ],
    [categories.data, t],
  );
  const selectedCategory = categories.data?.find((c) => c.id === values.category);

  const onSubmit = form.handleSubmit(async (formValues) => {
    setStale(false);
    const body = toHabitBody(formValues);
    try {
      if (id) {
        await update.mutateAsync({ id, body: { ...body, updated_at: updatedAt } });
        await saveReminders(id, existingReminders.data ?? [], formValues.reminders);
        toast.success(t('saved'));
        await navigate(`/habits/${id}`);
      } else {
        const created = await create.mutateAsync({
          ...body,
          keep_logging: true,
          reminders: formValues.reminders.map((time) => ({ local_time: time, enabled: true })),
        });
        toast.success(t('common:toast.habitCreated', { habit: created.title }));
        await navigate('/today', { replace: true });
      }
    } catch (problem) {
      if (isApiError(problem) && problem.code === 'stale_update') {
        setStale(true);
        return;
      }
      if (isApiError(problem)) {
        for (const [field, list] of Object.entries(problem.fieldErrors)) {
          if (field in initial)
            form.setError(field as keyof HabitFormValues, { message: list[0]?.message });
        }
      }
    }
  });

  const title = id ? t('titleEdit') : t('titleNew');
  const saveButton = (
    <Button type="submit" form="habit-form" loading={isSubmitting} disabled={!online}>
      {t('save')}
    </Button>
  );
  const pageActions = (
    <Inline variant="center">
      <IconButton label={t('common:actions.close')} onClick={() => void navigate(-1)}>
        <X size={20} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
      {saveButton}
    </Inline>
  );
  const content = (
    <>
      {/* eslint-disable-next-line no-restricted-syntax -- React hoists the modal page title. */}
      {modal ? <title>{t('common:pageTitle', { page: title })}</title> : null}
      {!online ? <Banner variant="offline">{t('common:onlineOnly')}</Banner> : null}
      {stale ? <Banner variant="warning">{t('stale')}</Banner> : null}
      {id ? <SupportingText size="sm">{t('changesFrom')}</SupportingText> : null}
      <SplitLayout variant="default">
        <GridForm id="habit-form" onSubmit={(event) => void onSubmit(event)}>
          <Stack minWidth gap="4">
            <FormSection title={t('type.label')}>
              <Controller
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <SegmentedControl
                    label={t('type.label')}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'positive', label: t('type.build') },
                      { value: 'negative', label: t('type.quit') },
                    ]}
                  />
                )}
              />
              <TextField
                label={t('title.label')}
                placeholder={t('title.placeholder')}
                maxLength={TITLE_MAX}
                showCounter
                value={values.title}
                error={error('title')}
                {...form.register('title')}
              />
              <TextAreaField
                label={`${t('description.label')} ${t('common:actions.optional')}`}
                placeholder={t('description.placeholder')}
                maxLength={500}
                {...form.register('description')}
              />
              <Inline variant="bottom">
                <SelectField
                  grow
                  label={t('category.label')}
                  options={categoryOptions}
                  {...form.register('category')}
                />
                <Button variant="outline" onClick={() => setCategoryDialog(true)}>
                  {t('category.new')}
                </Button>
              </Inline>
            </FormSection>
            <FormSection title={t('link.section')}>
              <RadioGroup label={t('link.section')}>
                <RadioCard
                  name="link_type"
                  value="free"
                  checked={values.link_type === 'free'}
                  onChange={() => form.setValue('link_type', 'free')}
                  title={t('link.free')}
                  description={t('link.freeHelp')}
                />
                <RadioCard
                  name="link_type"
                  value="calendar"
                  checked={values.link_type === 'calendar'}
                  disabled={!connected}
                  onChange={() => form.setValue('link_type', 'calendar')}
                  title={t('link.calendar')}
                  description={t('link.calendarHelp')}
                />
              </RadioGroup>
              {!connected ? (
                <SupportingText size="sm">
                  {t('link.noCalendar')}{' '}
                  <AppLink to="/settings/calendar" variant="inline">
                    {t('link.connect')}
                  </AppLink>
                </SupportingText>
              ) : null}
              {values.link_type === 'calendar' ? (
                <SelectField
                  label={t('link.seriesLabel')}
                  error={error('calendar_series')}
                  options={[
                    { value: '', label: t('link.seriesPlaceholder') },
                    ...(series.data ?? []).map((s) => ({
                      value: s.id,
                      label: `${s.title} · ${s.source_name}`,
                    })),
                  ]}
                  {...form.register('calendar_series')}
                />
              ) : null}
            </FormSection>
          </Stack>
          <Stack minWidth gap="4">
            <FormSection title={t('measure.section')}>
              {negative ? (
                <SupportingText size="sm">{t('negativeHelp')}</SupportingText>
              ) : (
                <>
                  <SelectField
                    label={t('measure.unit')}
                    options={UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) }))}
                    {...form.register('unit')}
                  />
                  <Inline variant="grid">
                    <NumberWithUnit
                      label={t('measure.min')}
                      unit={unitLabel(values.unit)}
                      value={minText}
                      error={error('minimum')}
                      onChange={(event) => setMinText(event.target.value)}
                      onBlur={() =>
                        form.setValue('minimum', parseDecimal(minText, i18n.language), {
                          shouldValidate: true,
                        })
                      }
                    />
                    <NumberWithUnit
                      label={t('measure.goal')}
                      unit={unitLabel(values.unit)}
                      value={goalText}
                      error={error('target', { goal: goalText, min: minText })}
                      onChange={(event) => setGoalText(event.target.value)}
                      onBlur={() =>
                        form.setValue('target', parseDecimal(goalText, i18n.language), {
                          shouldValidate: true,
                        })
                      }
                    />
                  </Inline>
                  <SupportingText size="xs">{t('measure.help')}</SupportingText>
                  {usesQuickAdds(values) ? (
                    <Stack gap="2">
                      <FieldLabel>{t('quickAdds.title')}</FieldLabel>
                      {values.quick_adds.length > 0 ? (
                        <Inline variant="wrap">
                          {values.quick_adds.map((amount) => (
                            <TimeChip
                              key={amount}
                              icon={null}
                              time={fmtQuick(amount)}
                              removeLabel={t('quickAdds.remove', { amount: fmtQuick(amount) })}
                              onRemove={() =>
                                form.setValue(
                                  'quick_adds',
                                  values.quick_adds.filter((value) => value !== amount),
                                  { shouldValidate: true },
                                )
                              }
                            />
                          ))}
                        </Inline>
                      ) : null}
                      {values.quick_adds.length < quickAddsMax ? (
                        <Inline variant="end">
                          <NumberWithUnit
                            compactWidth
                            label={t('quickAdds.value')}
                            unit={unitLabel(values.unit)}
                            value={quickText}
                            error={quickError ?? error('quick_adds', { max: quickAddsMax })}
                            onChange={(event) => setQuickText(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                addQuick();
                              }
                            }}
                          />
                          <AddTimeChip lifted label={t('quickAdds.add')} onClick={addQuick} />
                        </Inline>
                      ) : null}
                      <SupportingText size="xs">
                        {t('quickAdds.help', { count: quickAddsMax })}
                      </SupportingText>
                    </Stack>
                  ) : null}
                </>
              )}
            </FormSection>
            <FormSection title={t('frequency.section')}>
              <Controller
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <SegmentedControl
                    label={t('frequency.section')}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'daily', label: t('frequency.daily') },
                      { value: 'weekly', label: t('frequency.weekly') },
                      { value: 'monthly', label: t('frequency.monthly') },
                    ]}
                  />
                )}
              />
              {values.frequency === 'daily' ? (
                <Stack gap="1.5">
                  <FieldLabel>{t('frequency.specificDays')}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="schedule_days"
                    render={({ field }) => (
                      <DayPicker
                        label={t('frequency.specificDays')}
                        value={field.value}
                        onChange={field.onChange}
                        weekStartDay={me.data?.week_start_day ?? 0}
                      />
                    )}
                  />
                  {error('schedule_days') ? (
                    <InlineError>{error('schedule_days')}</InlineError>
                  ) : null}
                </Stack>
              ) : negative ? null : (
                <Stack gap="1.5">
                  <FieldLabel>{t('frequency.timesPerPeriod')}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="times_per_period"
                    render={({ field }) => (
                      <Stepper
                        value={field.value}
                        step={1}
                        min={1}
                        max={values.frequency === 'weekly' ? 7 : 31}
                        decreaseLabel="−1"
                        increaseLabel="+1"
                        onChange={field.onChange}
                      />
                    )}
                  />
                </Stack>
              )}
              {!negative && values.unit === 'check' ? (
                <Stack gap="1.5">
                  <FieldLabel>{t('frequency.logsPerDay')}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="checkins_per_day"
                    render={({ field }) => (
                      <Stepper
                        value={field.value}
                        step={1}
                        min={1}
                        max={10}
                        decreaseLabel="−1"
                        increaseLabel="+1"
                        onChange={field.onChange}
                      />
                    )}
                  />
                </Stack>
              ) : null}
              {usesCheckinLabels(values) ? (
                <FieldGroup variant="compact" legend={t('labels.title')}>
                  <CardGrid variant="form">
                    {Array.from({ length: values.checkins_per_day }, (_, index) => (
                      <TextField
                        key={index}
                        label={t('labels.item', { number: index + 1 })}
                        placeholder={String(index + 1)}
                        maxLength={labelMax}
                        value={values.checkin_labels[index] ?? ''}
                        error={labelError(index)}
                        onChange={(event) => {
                          const next = Array.from(
                            { length: Math.max(values.checkin_labels.length, index + 1) },
                            (_, i) => values.checkin_labels[i] ?? '',
                          );
                          next[index] = event.target.value;
                          form.setValue('checkin_labels', next, { shouldValidate: true });
                        }}
                      />
                    ))}
                  </CardGrid>
                  <SupportingText size="xs">{t('labels.help')}</SupportingText>
                </FieldGroup>
              ) : null}
            </FormSection>
            <FormSection title={t('reminders.section')}>
              <Inline variant="wrap">
                {values.reminders.map((time) => (
                  <TimeChip
                    key={time}
                    time={time}
                    removeLabel={t('reminders.remove', { time })}
                    onRemove={() =>
                      form.setValue(
                        'reminders',
                        values.reminders.filter((r) => r !== time),
                      )
                    }
                  />
                ))}
              </Inline>
              <Inline variant="end">
                <TimeField label={t('reminders.add')} value={newTime} onChange={setNewTime} />
                <AddTimeChip
                  label={t('reminders.add')}
                  onClick={() => {
                    if (
                      newTime &&
                      !values.reminders.includes(newTime) &&
                      values.reminders.length < 10
                    )
                      form.setValue('reminders', [...values.reminders, newTime].sort());
                    // PWA notifications: ask on the first reminder, from this user gesture.
                    if (newTime && permissionState() === 'default')
                      void Notification.requestPermission();
                    setNewTime('');
                  }}
                />
              </Inline>
            </FormSection>
          </Stack>
        </GridForm>
        <PreviewSection side label={t('preview.label')}>
          <HabitCard
            habit={{
              id: 'preview',
              title: values.title.trim() || t('title.placeholder'),
              kind: negative
                ? 'negative'
                : values.link_type === 'calendar'
                  ? 'calendar'
                  : values.unit === 'check'
                    ? values.checkins_per_day > 1
                      ? 'multi'
                      : 'check'
                    : 'quantity',
              category: selectedCategory
                ? { name: selectedCategory.name, color: selectedCategory.color }
                : null,
              unitLabel: unitLabel(values.unit),
              min: values.minimum ?? 0,
              goal: values.target ?? values.minimum ?? 0,
              value: 0,
              streak: 0,
              negativeWhat: values.title,
              segments: Array.from({ length: values.checkins_per_day }, (_, i) => ({
                label: values.checkin_labels[i]?.trim() || String(i + 1),
                done: false,
              })),
              quickAdds: usesQuickAdds(values) ? values.quick_adds : undefined,
            }}
            status="pending"
            detailsHref="#"
            onLog={() => undefined}
          />
        </PreviewSection>
      </SplitLayout>
      <CategoryFormDialog
        open={categoryDialog}
        onClose={() => setCategoryDialog(false)}
        onSaved={(category) => form.setValue('category', category.id)}
      />
    </>
  );

  if (modal) {
    return (
      <Dialog
        open
        kind="sheet"
        title={title}
        onClose={() => void navigate('/today', { replace: true })}
        footer={saveButton}
        size="wide"
      >
        {content}
      </Dialog>
    );
  }

  return (
    <Page title={title} actions={pageActions}>
      {content}
    </Page>
  );
}
