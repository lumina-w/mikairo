import {
  Banner,
  DayPicker,
  FormField,
  NumberWithUnit,
  SegmentedControl,
  SelectField,
  ServingField,
  Stack,
  Stepper,
  Text,
  TreePicker,
  type TreePickerArea,
  VolumeField,
} from '@mikairo/ui';
import { type ReactNode, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { User } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { useCreateHabit } from '@/features/habits/use-habits';
import {
  ALL_DAYS,
  chosenTree,
  draftProblems,
  type Currency,
  type FirstHabitDraft,
  type IsoWeekday,
  type MeasureUnit,
  subcategoryRefusal,
  suggestedServing,
  suggestedValues,
  type SubcategoryRefusal,
  TITLE_MAX,
  toHabitCreate,
} from '@/features/onboarding/first-habit';
import { StepFrame } from '@/features/onboarding/step-frame';
import { nextStep } from '@/features/onboarding/steps';
import { isApiError } from '@/shared/api/problem';
import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];
type OnboardingAnswers = components['schemas']['OnboardingAnswers'];

/** A tree name in the reader's language, the other one when it is missing (custom subcategories). */
function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/** A library control named by a visible label above it. */
function Labeled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <Stack gap={2}>
      <Text as="p" id={id} variant="label">
        {label}
      </Text>
      {children}
    </Stack>
  );
}

/** The screens step 11 is split in, so none of them scrolls; a yes or no habit skips `eachDay`. */
type Part = 'area' | 'name' | 'often' | 'eachDay' | 'horizon';
/** A glass, the serving when the subcategory suggests none. */
const DEFAULT_SERVING = 250;
const PARTS: readonly Part[] = ['area', 'name', 'often', 'eachDay', 'horizon'];

/**
 * Step 11: the first free habit, with the core of the flow 06 form (`POST /habits`), in parts:
 * area, name and unit, how often, each day (minimum and target), for how long.
 */
export function FirstHabitStep({
  answers,
  hasHabit,
  user,
}: {
  answers: OnboardingAnswers;
  hasHabit: boolean;
  user: User;
}) {
  const { t, i18n } = useTranslation('onboarding');
  const navigate = useNavigate();
  const tree = useLifeTree();
  const create = useCreateHabit();
  const locale = i18n.language;
  const ids = useId();
  const isoWeekStart = (user.week_start_day + 1) as IsoWeekday;

  const [subcategoryId, setSubcategoryId] = useState<string>();
  const [title, setTitle] = useState('');
  const [unit, setUnit] = useState<MeasureUnit>('times');
  const [currency, setCurrency] = useState<Currency>('cop');
  const [serving, setServing] = useState<number | null>(null);
  const [minimum, setMinimum] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [days, setDays] = useState<readonly IsoWeekday[]>(ALL_DAYS);
  const [timesPerPeriod, setTimesPerPeriod] = useState(3);
  const [horizon, setHorizon] = useState<7 | 30 | 90>(30);
  const [titleError, setTitleError] = useState<string>();
  const [refusal, setRefusal] = useState<SubcategoryRefusal>();
  const [touched, setTouched] = useState(false);
  const [part, setPart] = useState<Part>('area');

  const offered = useMemo(() => chosenTree(tree.data ?? [], answers), [tree.data, answers]);

  const subcategories = useMemo(() => {
    const byId = new Map<string, Subcategory>();
    for (const area of offered)
      for (const category of area.categories)
        for (const subcategory of category.subcategories) byId.set(subcategory.id, subcategory);
    return byId;
  }, [offered]);

  const areas = useMemo<TreePickerArea[]>(
    () =>
      offered.map((area) => ({
        key: area.key,
        name: nameIn(area, locale),
        description: locale.startsWith('en') ? area.description_en : area.description_es,
        categories: area.categories.map((category) => ({
          key: category.key,
          name: nameIn(category, locale),
          subcategories: category.subcategories.map((subcategory) => ({
            id: subcategory.id,
            name: nameIn(subcategory, locale),
            keywords: locale.startsWith('en') ? subcategory.keywords_en : subcategory.keywords_es,
            polarity: subcategory.polarity,
            custom: subcategory.is_custom,
          })),
        })),
      })),
    [offered, locale],
  );

  const subcategory = subcategoryId ? subcategories.get(subcategoryId) : undefined;
  const quit = subcategory?.polarity === 'quit';

  const applySuggestion = (
    next: Subcategory,
    nextUnit: MeasureUnit,
    nextCurrency: Currency,
    nextServing: number | null,
  ) => {
    const suggestion = suggestedValues(next, nextUnit, nextCurrency, nextServing);
    setMinimum(suggestion.minimum);
    setTarget(suggestion.target);
  };

  const pickSubcategory = (id: string) => {
    const next = subcategories.get(id);
    if (!next) return;
    setSubcategoryId(id);
    setRefusal(undefined);
    setUnit(next.default_unit);
    // A suggested serving, such as a 250 ml glass of water, starts on.
    const nextServing = suggestedServing(next, next.default_unit);
    setServing(nextServing);
    applySuggestion(next, next.default_unit, currency, nextServing);
  };

  const draft: FirstHabitDraft | undefined = subcategory && {
    currency,
    days,
    frequency,
    horizon,
    minimum,
    serving: unit === 'milliliters' ? serving : null,
    subcategory,
    target,
    timesPerPeriod,
    title,
    unit,
  };
  const problems = draft ? draftProblems(draft) : [];
  const show = (problem: (typeof problems)[number]) => touched && problems.includes(problem);
  const parts = unit === 'yes_no' ? PARTS.filter((value) => value !== 'eachDay') : PARTS;
  const partIndex = Math.max(0, parts.indexOf(part));
  const partProblems: Record<Part, boolean> = {
    area: !subcategory,
    name: problems.includes('title') || problems.includes('titleDigits'),
    often: problems.includes('days'),
    eachDay: problems.includes('minimum') || problems.includes('target'),
    horizon: false,
  };
  const partValid = !partProblems[part];
  const lastPart = partIndex === parts.length - 1;
  const goTo = (next: Part) => {
    setTouched(false);
    setPart(next);
  };

  const save = () => {
    if (!draft) return;
    setTitleError(undefined);
    setRefusal(undefined);
    create.mutate(toHabitCreate(draft), {
      onSuccess: () => void navigate(`/welcome/${nextStep('first-habit', user.has_password)}`),
      onError: (error) => {
        if (!isApiError(error)) return;
        const refused = subcategoryRefusal(error.fieldErrors.subcategory?.[0]?.code);
        // A refused answer sends the person back to the part where it is asked.
        if (error.status === 400 && refused) {
          setRefusal(refused);
          setPart('area');
        } else if (error.code === 'title_has_digits') {
          setTitleError(t('firstHabit.errors.titleDigits'));
          setPart('name');
        } else if (error.code === 'habit_title_taken') {
          setTitleError(t('firstHabit.errors.titleTaken'));
          setPart('name');
        } else if (error.status === 400 && error.fieldErrors.title?.[0]) {
          setTitleError(error.fieldErrors.title[0].message);
          setPart('name');
        }
      },
    });
  };

  const unitLabel = (value: MeasureUnit) =>
    value === 'money' ? currency.toUpperCase() : t(`firstHabit.units.${value}.short`);
  const typedDecimals = unit === 'money' && currency === 'usd' ? 2 : 0;
  const numberMessages = {
    valueMissing: t('firstHabit.errors.number'),
    badInput: t('firstHabit.errors.number'),
    rangeUnderflow: t('firstHabit.errors.number'),
    rangeOverflow: t('firstHabit.errors.number'),
  };
  const fieldFailed = titleError !== undefined || refusal !== undefined;
  const volumeLabels = {
    liters: t('firstHabit.volume.liters'),
    litersDescription: t('firstHabit.volume.litersDescription'),
    milliliters: t('firstHabit.volume.milliliters'),
    unit: t('firstHabit.volume.unit'),
  };
  /**
   * The minimum or the target in what the person types: glasses while the habit has a serving,
   * millilitres or litres for a volume, the unit's own words otherwise.
   */
  const amount = (field: {
    label: string;
    helper: string;
    error: string | undefined;
    value: number | null;
    onValueChange: (value: number | null) => void;
  }) =>
    serving !== null && unit === 'milliliters' ? (
      <NumberWithUnit
        {...field}
        placeholder={t('firstHabit.numberPlaceholder')}
        unit={t('firstHabit.serving.glasses')}
        locale={locale}
        decimals={0}
        min={0}
        required
        errorMessages={numberMessages}
        onBlur={() => setTouched(true)}
      />
    ) : unit === 'milliliters' ? (
      <VolumeField
        {...field}
        onValueChange={(value) => {
          field.onValueChange(value);
          setTouched(true);
        }}
        placeholder={t('firstHabit.numberPlaceholder')}
        labels={volumeLabels}
        locale={locale}
        min={0}
        required
        errorMessages={numberMessages}
      />
    ) : (
      <NumberWithUnit
        {...field}
        placeholder={t('firstHabit.numberPlaceholder')}
        unit={unitLabel(unit)}
        locale={locale}
        decimals={typedDecimals}
        min={0}
        required
        errorMessages={numberMessages}
        onBlur={() => setTouched(true)}
      />
    );
  // Turning glasses on or off keeps the amounts typed, converted to the new way of counting.
  const changeServing = (next: number | null) => {
    if (serving === null && next !== null) {
      const toGlasses = (ml: number | null) =>
        ml === null ? null : Math.max(1, Math.round(ml / next));
      setMinimum(toGlasses);
      setTarget(toGlasses);
    } else if (serving !== null && next === null) {
      const toMl = (glasses: number | null) => (glasses === null ? null : glasses * serving);
      setMinimum(toMl);
      setTarget(toMl);
    }
    setServing(next);
  };
  const next = () => {
    const following = parts[partIndex + 1];
    if (following) goTo(following);
    else save();
  };
  const previous = parts[partIndex - 1];

  if (hasHabit)
    return (
      <StepFrame
        step="first-habit"
        hasPassword={user.has_password}
        title={t('firstHabit.title')}
        subtitle={t('firstHabit.subtitle')}
        onContinue={() => void navigate(`/welcome/${nextStep('first-habit', user.has_password)}`)}
      >
        <Banner
          tone="success"
          title={t('firstHabit.doneTitle')}
          dismissLabel={t('actions.dismiss')}
          action={null}
        >
          {t('firstHabit.done')}
        </Banner>
      </StepFrame>
    );

  return (
    <StepFrame
      step="first-habit"
      hasPassword={user.has_password}
      title={t('firstHabit.title')}
      subtitle={t('firstHabit.subtitle')}
      subStep={{ current: partIndex + 1, total: parts.length }}
      onBack={previous ? () => goTo(previous) : undefined}
      valid={lastPart ? draft !== undefined && problems.length === 0 : partValid}
      saving={create.isPending}
      failed={(create.isError && !fieldFailed) || tree.isError}
      onContinue={next}
    >
      <Stack gap={6}>
        {part === 'area' ? (
          <TreePicker
            legend={t('firstHabit.place')}
            hint={t('firstHabit.placeHint')}
            headingLevel={2}
            areas={areas}
            loading={tree.isPending}
            value={subcategoryId}
            onValueChange={pickSubcategory}
            error={refusal ? t(`firstHabit.errors.${refusal}`) : undefined}
            locale={locale}
            searchLabel={t('firstHabit.search.label')}
            searchPlaceholder={t('firstHabit.search.placeholder')}
            searchClearLabel={t('firstHabit.search.clear')}
            noMatchesLabel={t('firstHabit.search.noMatches')}
            searchResultsLabel={(count) => t('firstHabit.search.results', { count })}
            onOther={() => undefined}
            otherDisabled
            otherDisabledReason={t('firstHabit.otherLater')}
            labels={{
              backToAreas: t('firstHabit.tree.backToAreas'),
              backToCategories: t('firstHabit.tree.backToCategories'),
              build: t('firstHabit.tree.build'),
              quit: t('firstHabit.tree.quit'),
              other: t('firstHabit.tree.other'),
              loading: t('firstHabit.tree.loading'),
            }}
          />
        ) : null}
        {subcategory && part === 'name' ? (
          <>
            <FormField
              label={t('firstHabit.name')}
              helper={t('firstHabit.nameHelper')}
              placeholder={t(
                quit ? 'firstHabit.namePlaceholderQuit' : 'firstHabit.namePlaceholder',
              )}
              required
              maxLength={TITLE_MAX}
              counterLabel={(count, max) => t('firstHabit.counter', { count, max })}
              errorMessages={{ valueMissing: t('firstHabit.errors.title') }}
              error={
                titleError ??
                (show('title')
                  ? t('firstHabit.errors.title')
                  : show('titleDigits')
                    ? t('firstHabit.errors.titleDigits')
                    : undefined)
              }
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleError(undefined);
              }}
              onBlur={() => setTouched(true)}
            />
            {subcategory.allowed_units.length > 1 ? (
              <SelectField
                label={t('firstHabit.unit')}
                placeholder={t('firstHabit.unitPlaceholder')}
                labels={{ empty: t('firstHabit.unitEmpty') }}
                value={unit}
                onValueChange={(value) => {
                  const next = value as MeasureUnit;
                  const nextServing = suggestedServing(subcategory, next);
                  setUnit(next);
                  setServing(nextServing);
                  applySuggestion(subcategory, next, currency, nextServing);
                }}
                options={subcategory.allowed_units.map((value) => ({
                  value,
                  label: t(`firstHabit.units.${value}.name`),
                }))}
              />
            ) : null}
            {unit === 'money' ? (
              <Labeled id={`${ids}-currency`} label={t('firstHabit.currency')}>
                <SegmentedControl
                  aria-labelledby={`${ids}-currency`}
                  value={currency}
                  fullWidth
                  onValueChange={(value) => {
                    const next = value === 'usd' ? 'usd' : 'cop';
                    setCurrency(next);
                    applySuggestion(subcategory, unit, next, null);
                  }}
                  options={[
                    { value: 'cop', label: 'COP' },
                    { value: 'usd', label: 'USD' },
                  ]}
                />
              </Labeled>
            ) : null}
            {unit === 'milliliters' ? (
              <ServingField
                label={t('firstHabit.serving.label')}
                helper={t('firstHabit.serving.helper')}
                defaultServing={suggestedServing(subcategory, unit) ?? DEFAULT_SERVING}
                locale={locale}
                errorMessages={numberMessages}
                amount={{
                  label: t('firstHabit.serving.size'),
                  helper: t('firstHabit.serving.sizeHelper'),
                  placeholder: t('firstHabit.numberPlaceholder'),
                  labels: volumeLabels,
                }}
                value={serving}
                onValueChange={changeServing}
              />
            ) : null}
          </>
        ) : null}
        {subcategory && part === 'often' ? (
          <>
            <Labeled id={`${ids}-frequency`} label={t('firstHabit.frequency')}>
              <SegmentedControl
                aria-labelledby={`${ids}-frequency`}
                value={frequency}
                fullWidth
                onValueChange={(value) => setFrequency(value === 'weekly' ? 'weekly' : 'daily')}
                options={[
                  { value: 'daily', label: t('firstHabit.daily') },
                  { value: 'weekly', label: t('firstHabit.weekly') },
                ]}
              />
            </Labeled>
            <DayPicker
              label={t('firstHabit.days')}
              locale={locale}
              weekStart={isoWeekStart}
              value={days}
              onValueChange={(value) => {
                setDays(value);
                setTimesPerPeriod((current) => Math.max(1, Math.min(current, value.length)));
              }}
              error={days.length === 0 ? t('firstHabit.errors.days') : undefined}
            />
            {frequency === 'weekly' && days.length > 0 ? (
              <Labeled id={`${ids}-times`} label={t('firstHabit.timesPerWeek')}>
                <Stepper
                  aria-labelledby={`${ids}-times`}
                  min={1}
                  max={days.length}
                  value={Math.min(timesPerPeriod, days.length)}
                  onValueChange={setTimesPerPeriod}
                  valueText={(_, value) => t('firstHabit.timesValue', { count: value })}
                  labels={{
                    decrease: t('firstHabit.timesDecrease'),
                    increase: t('firstHabit.timesIncrease'),
                    minimumReached: t('firstHabit.timesMinimum'),
                    maximumReached: t('firstHabit.timesMaximum'),
                  }}
                />
                <Text as="p" variant="bodySm" tone="muted">
                  {t('firstHabit.weeklyHint')}
                </Text>
              </Labeled>
            ) : null}
          </>
        ) : null}
        {subcategory && part === 'eachDay' && unit !== 'yes_no' ? (
          <Stack
            as="fieldset"
            gap={4}
            aria-labelledby={`${ids}-each-day`}
            aria-describedby={`${ids}-each-day-hint`}
          >
            <Stack gap={1}>
              <Text as="p" id={`${ids}-each-day`} variant="label">
                {t('firstHabit.eachDay')}
              </Text>
              <Text as="p" id={`${ids}-each-day-hint`} variant="bodySm" tone="muted">
                {t(quit ? 'firstHabit.eachDayHintQuit' : 'firstHabit.eachDayHint')}
              </Text>
            </Stack>
            {amount({
              label: t(quit ? 'firstHabit.limit' : 'firstHabit.minimum'),
              helper: t(quit ? 'firstHabit.limitHelper' : 'firstHabit.minimumHelper'),
              error: show('minimum') ? t('firstHabit.errors.minimum') : undefined,
              value: minimum,
              onValueChange: setMinimum,
            })}
            {amount({
              label: t('firstHabit.target'),
              helper: t(quit ? 'firstHabit.targetHelperQuit' : 'firstHabit.targetHelper'),
              error: show('target')
                ? t(quit ? 'firstHabit.errors.targetQuit' : 'firstHabit.errors.target')
                : undefined,
              value: target,
              onValueChange: setTarget,
            })}
          </Stack>
        ) : null}
        {subcategory && part === 'horizon' ? (
          <Labeled id={`${ids}-horizon`} label={t('firstHabit.horizon')}>
            <SegmentedControl
              aria-labelledby={`${ids}-horizon`}
              value={String(horizon)}
              fullWidth
              onValueChange={(value) => setHorizon(Number(value) as 7 | 30 | 90)}
              options={[
                { value: '7', label: t('firstHabit.horizonDays', { count: 7 }) },
                { value: '30', label: t('firstHabit.horizonDays', { count: 30 }) },
                { value: '90', label: t('firstHabit.horizonDays', { count: 90 }) },
              ]}
            />
          </Labeled>
        ) : null}
      </Stack>
    </StepFrame>
  );
}
