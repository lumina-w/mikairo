import {
  Banner,
  Button,
  CheckboxField,
  FormField,
  ListRow,
  SelectField,
  StepDialog,
  StepDialogFields,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  dayFor,
  FREQUENCIES,
  NAME_MAX,
  newPlanDraft,
  planBody,
  type PlanDraft,
  planDraftOf,
  type PlanProblem,
  planProblem,
} from '@/features/savings/plan-draft';
import type { SavingsPlan } from '@/features/savings/savings-math';
import { useSavingsText, weekdayName } from '@/features/savings/savings-text';
import {
  type SavingsPlanList,
  useCreatePlan,
  usePlanPreview,
  useUpdatePlan,
} from '@/features/savings/use-savings';
import type { Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';

/** The steps of the form; the summary shows what a new plan asks for before it is saved. */
type PlanStep = 'money' | 'when' | 'review';
const PROBLEM_STEPS: Record<PlanProblem, PlanStep> = {
  name: 'money',
  total: 'money',
  totalLow: 'money',
  starting: 'money',
  deadline: 'when',
};

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const MONTH_DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

/**
 * Creates a savings plan or edits one (flow 24, steps 1, 2 and 10). Before saving a new one it
 * shows what it would ask for and what each open checkpoint would expect with it.
 */
export function PlanDialog({
  objective,
  list,
  plan,
  today,
  onClose,
}: {
  objective: Objective;
  list: SavingsPlanList | undefined;
  /** The plan to edit; without one it creates one. */
  plan?: SavingsPlan;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['savings', 'habitForm', 'goals', 'vision']);
  const currency = objective.currency ?? 'cop';
  const { money, day, explain } = useSavingsText(currency);
  const { checkpointName } = useVisionText();
  const create = useCreatePlan(objective.id);
  const update = useUpdatePlan();
  const [draft, setDraft] = useState<PlanDraft>(() =>
    plan ? planDraftOf(plan, currency) : newPlanDraft(objective, list, currency, today),
  );
  const [step, setStep] = useState<PlanStep>('money');
  const [fill, setFill] = useState(false);
  const change = (patch: Partial<PlanDraft>) => setDraft((value) => ({ ...value, ...patch }));
  const firstDay = objective.first_day > today ? objective.first_day : today;
  // A deadline that already passed only has to be a new one when it changes.
  const kept = plan && draft.deadline === plan.deadline;
  const problem = planProblem(draft, {
    firstDay: kept ? plan.first_day : firstDay,
    lastDay: objective.deadline,
  });
  const body = problem ? undefined : planBody(draft, currency);
  const preview = usePlanPreview(objective.id, plan ? undefined : body);
  const shown = body && !plan ? preview.data : undefined;
  const { isPending: creating, error: createError } = create;
  const error = createError ?? update.error ?? (shown ? null : preview.error);
  const says = (...names: PlanProblem[]) =>
    problem && names.includes(problem) ? t(`form.problem.${problem}`) : undefined;
  const typedError = (value: string, ...names: PlanProblem[]) =>
    value.trim() ? says(...names) : undefined;
  const done = {
    onSuccess: () => {
      toast(t('form.saved'), { tone: 'success' });
      onClose();
    },
  };
  const save = () => {
    if (!body) return;
    if (plan) {
      const { name, total, deadline, frequency, day } = body;
      update.mutate({ id: plan.id, body: { name, total, deadline, frequency, day } }, done);
    } else
      create.mutate(
        { ...body, fill_checkpoints: fill },
        {
          onSuccess: (list) => {
            done.onSuccess();
            // What was already saved reached the target, which closes the objective.
            if (!list.editable)
              toast(t('vision:closing.byItself', { title: objective.title }), { tone: 'success' });
          },
        },
      );
  };

  const steps: readonly PlanStep[] = plan ? ['money', 'when'] : ['money', 'when', 'review'];
  const position = steps.indexOf(step);
  const next = steps[position + 1];
  const previous = steps[position - 1];
  const wrong = problem && steps.indexOf(PROBLEM_STEPS[problem]) <= position ? problem : undefined;
  const pending = creating || update.isPending;
  // Nothing is saved before the person has seen what the plan asks for.
  const waiting = step === 'review' && !shown && !error;
  const blocked = wrong
    ? { disabled: true as const, disabledReason: t(`form.problem.${wrong}`) }
    : waiting
      ? { loading: true as const, loadingReason: t('loading') }
      : {};

  return (
    <StepDialog
      open
      title={t(plan ? 'form.edit' : 'form.new')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      closeDisabledReason={pending ? t('saving') : undefined}
      busy={pending}
      progress={{
        name: t('form.steps.name'),
        label: t('form.steps.progress', {
          step: position + 1,
          total: steps.length,
          name: t(`form.steps.${step}`),
        }),
        step: position + 1,
        total: steps.length,
      }}
      {...(previous
        ? { back: { label: t('goals:form.steps.back'), onBack: () => setStep(previous) } }
        : {})}
      banner={
        error ? (
          <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
            {explain(error)}
          </Banner>
        ) : undefined
      }
      onSubmit={(event) => {
        event.preventDefault();
        if (wrong || waiting) return;
        if (next) setStep(next);
        else save();
      }}
      actions={
        next ? (
          <Button type="submit" icon={ArrowRight} {...blocked}>
            {t('goals:form.steps.next')}
          </Button>
        ) : (
          <Button
            type="submit"
            icon={Check}
            {...(pending ? { loading: true as const, loadingReason: t('saving') } : blocked)}
          >
            {t('save')}
          </Button>
        )
      }
    >
      {step === 'money' ? (
        <>
          <Text tone="muted">{t('form.about')}</Text>
          <FormField
            label={t('form.name')}
            placeholder={t('form.namePlaceholder')}
            required
            maxLength={NAME_MAX}
            counterLabel={(count, max) => t('counter', { count, max })}
            errorMessages={{ valueMissing: t('form.problem.name') }}
            value={draft.name}
            onChange={(event) => change({ name: event.target.value })}
          />
          <StepDialogFields>
            <FormField
              type="number"
              min={1}
              step={1}
              label={t('form.total', { currency: currency.toUpperCase() })}
              placeholder={t('form.totalPlaceholder')}
              required
              errorMessages={{
                valueMissing: t('form.problem.total'),
                badInput: t('form.problem.total'),
              }}
              error={typedError(draft.total, 'total', 'totalLow')}
              value={draft.total}
              onChange={(event) => change({ total: event.target.value })}
            />
            {plan ? null : (
              <FormField
                type="number"
                min={0}
                step={1}
                label={t('form.starting', { currency: currency.toUpperCase() })}
                placeholder="0"
                helper={t('form.startingHelp')}
                required
                errorMessages={{
                  valueMissing: t('form.problem.starting'),
                  badInput: t('form.problem.starting'),
                }}
                error={typedError(draft.starting, 'starting')}
                value={draft.starting}
                onChange={(event) => change({ starting: event.target.value })}
              />
            )}
          </StepDialogFields>
        </>
      ) : null}
      {step === 'when' ? (
        <>
          <StepDialogFields>
            <FormField
              type="date"
              calendar={{
                labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
                locale: i18n.language,
                today,
              }}
              label={t('form.deadline')}
              helper={t('form.deadlineHelp', { day: day(objective.deadline) })}
              placeholder={t('form.deadlinePlaceholder')}
              min={firstDay}
              max={objective.deadline}
              outOfRangeReason={t('form.problem.deadline')}
              required
              errorMessages={{
                valueMissing: t('form.problem.deadline'),
                rangeUnderflow: t('form.problem.deadline'),
                rangeOverflow: t('form.problem.deadline'),
              }}
              value={draft.deadline}
              onChange={(event) => change({ deadline: event.target.value })}
            />
            <SelectField
              label={t('form.frequency')}
              placeholder={t('form.frequency')}
              labels={{ empty: '' }}
              required
              value={draft.frequency}
              onValueChange={(value) => {
                const frequency = FREQUENCIES.find((item) => item === value);
                if (frequency) change({ frequency, day: dayFor(frequency, draft) });
              }}
              options={FREQUENCIES.map((value) => ({ value, label: t(`frequency.${value}`) }))}
            />
            <SelectField
              label={t('form.day')}
              placeholder={t('form.day')}
              labels={{ empty: '' }}
              required
              value={String(draft.day)}
              onValueChange={(value) => change({ day: Number(value) })}
              options={(draft.frequency === 'monthly' ? MONTH_DAYS : WEEKDAYS).map((value) => ({
                value: String(value),
                label:
                  draft.frequency === 'monthly' ? String(value) : weekdayName(value, i18n.language),
              }))}
            />
          </StepDialogFields>
          {draft.frequency === 'monthly' && draft.day > 28 ? (
            <Text variant="caption" tone="muted">
              {t('form.shortMonth')}
            </Text>
          ) : null}
        </>
      ) : null}
      {step === 'review' ? (
        <>
          {shown ? (
            <Banner
              tone="info"
              title={t(`preview.title.${draft.frequency}`, { amount: money(shown.contribution) })}
              dismissLabel={t('dismiss')}
              action={null}
            >
              {t('preview.body', {
                count: shown.periods_left,
                day: shown.due_on ? day(shown.due_on) : '',
              })}
            </Banner>
          ) : null}
          {shown && shown.checkpoints.length > 0 ? (
            <Stack gap={3}>
              <Text as="h3" variant="eyebrow" tone="muted">
                {t('preview.checkpoints')}
              </Text>
              <StepDialogFields as="ul">
                {shown.checkpoints.map((row) => (
                  <ListRow
                    key={row.checkpoint}
                    as="li"
                    title={checkpointName(row)}
                    description={t('checkpoints.now', { amount: money(row.expected_value ?? 0) })}
                    value={money(row.proposed_value)}
                  />
                ))}
              </StepDialogFields>
              <CheckboxField
                checked={fill}
                onChange={(event) => setFill(event.target.checked)}
                helper={t('preview.fillHelp')}
              >
                {t('preview.fill')}
              </CheckboxField>
            </Stack>
          ) : null}
        </>
      ) : null}
    </StepDialog>
  );
}
