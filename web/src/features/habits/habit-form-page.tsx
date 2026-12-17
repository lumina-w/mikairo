import { AppLink } from '@/shared/ui/molecules/app-link';
import { RadioGroup } from '@/shared/ui/molecules/radio-group';
import { Inline } from '@/shared/ui/atoms/inline';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { PreviewSection } from '@/shared/ui/templates/preview-section';
import { GridForm } from '@/shared/ui/molecules/grid-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { CategoryFormDialog } from '@/features/categories/category-form-dialog';
import { useCategories } from '@/features/categories/use-categories';
import { useCalendarIntegration, useCalendarSeries } from '@/features/integrations/use-calendar';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { Button, IconButton } from '@/shared/ui/atoms/button';
import { TimeField } from '@/shared/ui/molecules/time-field';
import { Banner } from '@/shared/ui/molecules/banner';
import { FormSection } from '@/shared/ui/molecules/form-section';
import { RadioCard } from '@/shared/ui/molecules/radio-card';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { SelectField } from '@/shared/ui/molecules/select-field';
import { TextAreaField, TextField } from '@/shared/ui/molecules/text-field';
import { AddTimeChip, TimeChip } from '@/shared/ui/molecules/time-chip';
import { HabitCard } from '@/shared/ui/organisms/habit-card';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { toast } from '@/shared/ui/organisms/toast-store';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { Page } from '@/shared/ui/templates/page';
import {
  TITLE_MAX,
  fromHabit,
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
import { useCreateHabit, useHabit, useUpdateHabit } from '@/features/habits/use-habits';
import { useReminders, useSaveReminders } from '@/features/habits/use-reminders';
import { permissionState } from '@/features/notifications/local-notifications';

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
  const { t } = useTranslation(['habitForm', 'common', 'categories']);
  const navigate = useNavigate();
  const online = useOnline();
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
  const schema = useHabitFormSchema();

  const form = useForm<HabitFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: initial,
    shouldFocusError: true,
  });
  const { errors, isSubmitting } = form.formState;
  const values = useWatch({ control: form.control }) as HabitFormValues;
  const unitLabel = useUnitLabel();
  const error = (name: keyof HabitFormValues, params: Record<string, unknown> = {}) => {
    const message = errors[name]?.message;
    return message ? t(`errors.${message}`, params) : undefined;
  };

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
            <HabitRulesFields form={form} values={values} />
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
            habit={previewHabit(values, {
              title: values.title.trim() || t('title.placeholder'),
              unitLabel: unitLabel(values.unit),
              category: selectedCategory
                ? { name: selectedCategory.name, color: selectedCategory.color }
                : null,
            })}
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
