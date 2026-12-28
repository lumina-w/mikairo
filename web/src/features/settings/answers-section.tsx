import {
  Banner,
  CheckboxGroup,
  ListRow,
  ListSection,
  RadioCardGroup,
  ScaleField,
  Stack,
  Tabs,
} from '@mikairo/ui';
import { Gauge, Lightbulb, Target, Timer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { localizedName } from '@/features/categories/use-life-tree';
import { type ChoiceField, choiceSteps } from '@/features/onboarding/choice-steps';
import { startingPlan } from '@/features/onboarding/starting-plan';
import {
  type OnboardingAnswers,
  useLifeAreas,
  useOnboardingAnswers,
  useUpdateAnswers,
} from '@/features/onboarding/use-onboarding';
import { SettingsSection } from '@/features/settings/settings-section';
import { describeError } from '@/shared/api/describe-error';

type AnswerField = ChoiceField | 'focus_areas' | 'experience_level';
type Draft = Pick<OnboardingAnswers, AnswerField>;

/** The six answers in the four tabs of the form, so none scrolls on a computer. */
const tabs = [
  { key: 'goal', fields: ['intent'] },
  { key: 'areas', fields: ['focus_areas'] },
  { key: 'level', fields: ['experience_level', 'main_obstacle'] },
  { key: 'routine', fields: ['daily_minutes', 'current_tracking'] },
] as const satisfies readonly { key: string; fields: readonly AnswerField[] }[];

type TabKey = (typeof tabs)[number]['key'];

const fields: readonly AnswerField[] = tabs.flatMap((tab) => tab.fields);

const draftOf = (answers: OnboardingAnswers): Draft => ({
  intent: answers.intent,
  focus_areas: answers.focus_areas,
  experience_level: answers.experience_level,
  main_obstacle: answers.main_obstacle,
  daily_minutes: answers.daily_minutes,
  current_tracking: answers.current_tracking,
});

/** Settings › My answers (flow 04, decision 1). */
export function AnswersSection({ onClose }: { onClose: () => void }) {
  const answers = useOnboardingAnswers();
  return answers.data ? <Answers answers={answers.data} onClose={onClose} /> : null;
}

/**
 * The six onboarding answers and the starting point computed from them on the device. Saving them
 * changes the suggestions only; nothing already created changes.
 */
function Answers({ answers, onClose }: { answers: OnboardingAnswers; onClose: () => void }) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const update = useUpdateAnswers();
  const areas = useLifeAreas();
  const [draft, setDraft] = useState(() => draftOf(answers));
  const [tab, setTab] = useState<TabKey>('goal');
  const [noAreas, setNoAreas] = useState(false);
  const saved = draftOf(answers);
  const changes = Object.fromEntries(
    fields
      .filter((field) => JSON.stringify(draft[field]) !== JSON.stringify(saved[field]))
      .map((field) => [field, draft[field]]),
  );
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const areaNames = (keys: readonly string[] | null) =>
    (keys ?? [])
      .map((key) => areas.data?.find((area) => area.key === key))
      .filter((area) => area !== undefined)
      .map((area) => localizedName(area, i18n.language));

  const valueOf = (field: AnswerField): string => {
    if (field === 'focus_areas') {
      const names = areaNames(answers.focus_areas);
      return names.length ? list.format(names) : t('edit.notSet');
    }
    if (field === 'experience_level')
      return answers.experience_level === null
        ? t('edit.notSet')
        : t('onboarding:experience.value', { value: answers.experience_level });
    const value = answers[field];
    return value ? t(`onboarding:${choiceSteps[field].copy}.${value}`) : t('edit.notSet');
  };

  const set = (field: AnswerField, value: unknown) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const control = (field: AnswerField) => {
    const legend = t(`edit.answers.${field}`);
    if (field === 'focus_areas')
      return (
        <CheckboxGroup
          key={field}
          legend={legend}
          name={field}
          max={3}
          columns={2}
          value={draft.focus_areas ?? []}
          onValueChange={(value) => {
            setNoAreas(false);
            set(field, value);
          }}
          error={noAreas ? t('edit.answerRequired') : undefined}
          labels={{
            counter: (count, max) => t('onboarding:areas.counter', { count, max }),
            maxReached: t('onboarding:areas.maxReached'),
          }}
          options={(areas.data ?? []).map((area) => ({
            value: area.key,
            label: localizedName(area, i18n.language),
          }))}
        />
      );
    if (field === 'experience_level')
      return (
        <ScaleField
          key={field}
          legend={legend}
          name={field}
          min={1}
          max={10}
          columns={5}
          value={draft.experience_level ?? undefined}
          onValueChange={(value) => set(field, value)}
          labels={{
            minAnchor: t('onboarding:experience.min'),
            maxAnchor: t('onboarding:experience.max'),
            valueLabel: (number) => t('onboarding:experience.value', { value: number }),
          }}
        />
      );
    const { copy, options, withDescription } = choiceSteps[field];
    return (
      <RadioCardGroup
        key={field}
        legend={legend}
        name={field}
        columns={options.length === 4 ? 2 : 1}
        value={draft[field] ?? ''}
        onValueChange={(value) => set(field, value)}
        options={options.map((option) => ({
          value: option,
          label: t(`onboarding:${copy}.${option}`),
          description: withDescription ? t(`onboarding:${copy}.${option}Body`) : undefined,
        }))}
      />
    );
  };

  const plan = startingPlan(answers);
  const planAreas = plan ? areaNames(plan.areas) : [];
  const join = (...parts: string[]) => parts.join(' · ');
  return (
    <SettingsSection
      size="lg"
      title={t('page.answersTitle')}
      description={t('edit.answersHelp')}
      onClose={onClose}
      facts={fields.map((field) => ({ label: t(`edit.answers.${field}`), value: valueOf(field) }))}
      details={
        plan ? (
          <ListSection headingLevel="h3" title={t('edit.startingPoint')}>
            <ListRow
              as="li"
              divider
              icon={Gauge}
              title={t('onboarding:plan.levelLabel')}
              description={join(
                t(`onboarding:plan.${plan.level}`),
                t('onboarding:plan.habits', { count: plan.habits }),
              )}
            />
            <ListRow
              as="li"
              divider
              icon={Timer}
              title={t('onboarding:plan.minimumLabel')}
              description={t('onboarding:plan.minimum', plan.minimum)}
            />
            <ListRow
              as="li"
              divider
              icon={Target}
              title={t('onboarding:plan.focusLabel')}
              description={join(
                t(`onboarding:plan.${plan.intent}`),
                ...(planAreas.length ? [list.format(planAreas)] : []),
              )}
            />
            <ListRow
              as="li"
              divider
              icon={Lightbulb}
              title={t('onboarding:plan.tipLabel')}
              description={t(`onboarding:plan.${plan.tip}`)}
            />
          </ListSection>
        ) : null
      }
      banner={
        update.isError ? (
          <Banner
            tone="error"
            title={t('edit.failedTitle')}
            action={null}
            dismissLabel={t('edit.dismiss')}
            onDismiss={update.reset}
          >
            {describeError(update.error)}
          </Banner>
        ) : null
      }
      form={{
        title: t('edit.answersEdit'),
        dirty: Object.keys(changes).length > 0,
        saving: update.isPending,
        onReset: () => {
          setDraft(draftOf(answers));
          setTab('goal');
          setNoAreas(false);
          update.reset();
        },
        onSave: (done) => {
          if (changes.focus_areas && draft.focus_areas?.length === 0) {
            setNoAreas(true);
            setTab('areas');
            return;
          }
          update.mutate(changes, { onSuccess: done });
        },
        children: (
          <Tabs
            aria-label={t('page.answersTitle')}
            invalidLabel={t('onboarding:areas.tabInvalid')}
            value={tab}
            onValueChange={(next) => setTab(next as TabKey)}
            items={tabs.map((item) => ({
              value: item.key,
              label: t(`edit.answerTabs.${item.key}`),
              invalid: item.key === 'areas' && noAreas,
              panel: <Stack gap={5}>{item.fields.map(control)}</Stack>,
            }))}
          />
        ),
      }}
    />
  );
}
