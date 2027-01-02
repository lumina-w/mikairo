import { Banner, Button, Dialog, SelectField, Stack, Text, toast } from '@mikairo/ui';
import { Check, ListChecks, ListPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unitScale } from '@/features/goals/goal-metric-format';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { Failure } from '@/features/vision/checkpoint-dialogs';
import { FillAllDialog } from '@/features/vision/fill-all-dialog';
import { checkpointInput, proposedOf } from '@/features/vision/objective-draft';
import { takersOf } from '@/features/vision/objective-takers';
import { useExpectedField } from '@/features/vision/use-expected-field';
import {
  type Objective,
  useAddCheckpoint,
  type VisionOverview,
} from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { periodOf, type VisionPeriod } from '@/features/vision/vision-periods';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';

/** How many periods the notice names before it counts the rest. */
const NAMED = 3;

/**
 * The quarters and months of the year that still have no objective, and the way to give them one. It
 * only says it: nothing else waits for it (R33).
 */
export function MissingPeriods({
  missing,
  objectives,
  year,
  online,
}: {
  missing: VisionOverview['missing'];
  objectives: readonly Objective[];
  year: number;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('vision');
  const { periodName } = useVisionText();
  const [filling, setFilling] = useState<'one' | 'all'>();
  const periods = missing.flatMap((row) => periodOf(row) ?? []);
  if (periods.length === 0) return null;
  // Achievements are written one by one: a sentence has nothing to propose.
  const measured = objectives.filter(
    (row) => row.target !== null && periods.some((period) => takersOf([row], period).length > 0),
  );
  const blocked = blockedBy(online ? undefined : t('offlineReason'));
  const named = periods.slice(0, NAMED).map(periodName);
  const rest = periods.length - named.length;
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format([
    ...named,
    ...(rest > 0 ? [t('missing.more', { count: rest })] : []),
  ]);
  return (
    <>
      <Banner
        tone="info"
        title={t('missing.title', { count: periods.length })}
        dismissLabel={t('dismiss')}
        action={
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={ListPlus}
              {...blocked}
              onClick={() => setFilling('one')}
            >
              {t('missing.complete')}
            </Button>
            {measured.length > 0 ? (
              <Button
                type="button"
                size="sm"
                icon={ListChecks}
                {...blocked}
                onClick={() => setFilling('all')}
              >
                {t('missing.completeAll')}
              </Button>
            ) : null}
          </>
        }
      >
        {t('missing.body', { periods: names })}
      </Banner>
      {filling === 'all' ? (
        <FillAllDialog
          periods={periods}
          objectives={measured}
          onClose={() => setFilling(undefined)}
        />
      ) : null}
      {filling === 'one' ? (
        <FillPeriodDialog
          periods={periods}
          objectives={objectives}
          year={year}
          onClose={() => setFilling(undefined)}
        />
      ) : null}
    </>
  );
}

/**
 * Gives a period that has none an objective of the year: which one and what it should have by then,
 * already proposed. It stays open, on the next one, until none is missing.
 */
function FillPeriodDialog({
  periods,
  objectives,
  year,
  onClose,
}: {
  periods: readonly VisionPeriod[];
  objectives: readonly Objective[];
  year: number;
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const { periodName } = useVisionText();
  const openForm = useOpenForm();
  const add = useAddCheckpoint();
  const [asked, setAsked] = useState('');
  const [chosen, setChosen] = useState('');
  const [written, setWritten] = useState<string>();
  // The one just completed leaves the list: the first of the others takes its place.
  const period = periods.find(({ key }) => key === asked) ?? periods[0];
  const takers = period ? takersOf(objectives, period) : [];
  const objective = takers.find(({ id }) => id === chosen) ?? takers[0];
  const value = written ?? (objective && period ? proposedOf(objective, period.end) : '');
  const { field, reason } = useExpectedField(objective, value, setWritten);
  if (!period) return null;
  const save = () => {
    if (!objective || reason) return;
    const last = periods.length === 1;
    // Not in the callbacks of the mutation: with the last one this leaves the page before they run.
    add
      .mutateAsync({
        id: objective.id,
        body: checkpointInput(period, objective.type, value, unitScale(objective)),
      })
      .then(
        () => {
          toast(t('checkpoint.saved'), { tone: 'success' });
          setWritten(undefined);
          if (last) onClose();
        },
        () => undefined,
      );
  };
  return (
    <Dialog
      open
      title={t('missing.complete')}
      description={t('missing.left', { count: periods.length })}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        objective
          ? {
              variant: 'primary',
              icon: Check,
              label: t('save'),
              ...(add.isPending ? { loadingReason: t('saving') } : {}),
              ...(reason ? { disabledReason: reason } : {}),
              onSelect: save,
            }
          : {
              variant: 'primary',
              icon: Plus,
              label: t('board.add'),
              onSelect: () => {
                onClose();
                openForm(`/vision/objectives/new?year=${year}`);
              },
            },
      ]}
    >
      <Stack gap={4}>
        <Failure error={add.error} />
        <SelectField
          label={t('checkpoint.period')}
          placeholder={t('checkpoint.period')}
          labels={{ empty: t('checkpoint.noneFree') }}
          required
          value={period.key}
          onValueChange={(key) => {
            setAsked(key);
            setWritten(undefined);
          }}
          options={periods.map((item) => ({ value: item.key, label: periodName(item) }))}
        />
        {objective ? (
          <SelectField
            label={t('missing.objective')}
            placeholder={t('missing.objective')}
            labels={{ empty: t('missing.none') }}
            required
            value={objective.id}
            onValueChange={(id) => {
              setChosen(id);
              setWritten(undefined);
            }}
            options={takers.map(({ id, title }) => ({ value: id, label: title }))}
          />
        ) : (
          <Text tone="muted">{t('missing.none')}</Text>
        )}
        {field}
      </Stack>
    </Dialog>
  );
}
