import {
  CheckboxGroup,
  FormField,
  ListRow,
  ListSection,
  PageLoading,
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
  Lightbulb,
  NotebookPen,
  Target,
  Timer,
  TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type User, useMe } from '@/features/account/use-me';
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
import { formatLocalDate } from '@/shared/lib/dates';

type CalendarCopy = Parameters<typeof FormField>[0] extends { calendar?: infer C }
  ? NonNullable<C> extends { labels: infer L }
    ? L
    : never
  : never;

/** Settings › Your starting point (flow 04): the birth date, the answers and what comes of them. */
export function SettingsStartingPoint() {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.data) return <PageLoading label={t('nav.startingPoint')} />;
  const user = me.data;
  const age = user.birth_date ? ageOn(user.birth_date, todayIn(user.timezone)) : null;
  return (
    <Stack gap={6}>
      <ListSection title={t('edit.aboutYou')}>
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
          onClick={() => setOpen(true)}
        />
      </ListSection>
      <AnswersSection user={user} />
      <BirthDateSheet user={user} open={open} onClose={() => setOpen(false)} />
    </Stack>
  );
}

interface SheetProps {
  onClose: () => void;
  open: boolean;
  user: User;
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
function AnswersSection({ user }: { user: User }) {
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
