import {
  Dialog,
  FormField,
  Pagination,
  SelectField,
  Stack,
  StepDialogFields,
  Text,
  toast,
} from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unitScale } from '@/features/goals/goal-metric-format';
import { Failure } from '@/features/vision/checkpoint-dialogs';
import { checkpointInput, isExpectedValid, proposedOf } from '@/features/vision/objective-draft';
import { takersOf } from '@/features/vision/objective-takers';
import { type Objective, useAddCheckpoints } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import type { VisionPeriod } from '@/features/vision/vision-periods';
import { usePages } from '@/shared/hooks/use-pages';

/** Three rows of two fields: what the dialog shows without a scroll. */
const PAGE = 6;

/**
 * Gives every missing period that an objective with a measure reaches its amount at once: each one
 * proposed, to change or to leave empty. They are saved in one request, all or none.
 */
export function FillAllDialog({
  periods,
  objectives,
  onClose,
}: {
  periods: readonly VisionPeriod[];
  /** Those with a measure that reach at least one of the periods. */
  objectives: readonly Objective[];
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const { amount, periodName } = useVisionText();
  const add = useAddCheckpoints();
  // As they were on opening: the page refreshes behind it before the dialog closes.
  const [options] = useState(() =>
    objectives.map((objective) => ({
      objective,
      rows: periods.filter((period) => takersOf([objective], period).length > 0),
    })),
  );
  const [chosen, setChosen] = useState('');
  const [written, setWritten] = useState<Readonly<Record<string, string>>>({});
  const option = options.find(({ objective }) => objective.id === chosen) ?? options[0];
  const { shown, pagination, goTo } = usePages(option?.rows ?? [], PAGE, t('missing.pages'));
  if (!option) return null;
  const { objective, rows } = option;
  const scale = unitScale(objective);
  const limits = {
    start: String((objective.start_value ?? 0) / scale),
    target: String((objective.target ?? 0) / scale),
  };
  const range = t('checkpoint.range', {
    start: amount(objective, objective.start_value ?? 0),
    target: amount(objective, objective.target ?? 0),
  });
  const valueOf = ({ key, end }: VisionPeriod) => written[key] ?? proposedOf(objective, end);
  const isWrong = (period: VisionPeriod) => {
    const value = valueOf(period).trim();
    return value !== '' && !isExpectedValid(limits, value);
  };
  const filled = rows.filter((period) => valueOf(period).trim() !== '');
  // It may be on another page, so the reason names it.
  const wrong = rows.find(isWrong);
  const reason = wrong
    ? t('missing.wrong', { period: periodName(wrong), range })
    : filled.length === 0
      ? t('missing.nothing')
      : undefined;
  const save = () => {
    if (reason) return;
    add
      .mutateAsync({
        id: objective.id,
        checkpoints: filled.map((period) =>
          checkpointInput(period, objective.type, valueOf(period), scale),
        ),
      })
      .then(
        () => {
          toast(t('missing.saved', { count: filled.length }), { tone: 'success' });
          onClose();
        },
        // The dialog shows why, and keeps what was written.
        () => undefined,
      );
  };
  return (
    <Dialog
      open
      size="lg"
      title={t('missing.completeAll')}
      description={t('missing.allAbout')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      {...(add.isPending ? { closeDisabledReason: t('saving') } : {})}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('missing.saveAll', { count: filled.length }),
          ...(add.isPending ? { loadingReason: t('saving') } : {}),
          ...(reason ? { disabledReason: reason } : {}),
          onSelect: save,
        },
      ]}
    >
      <Stack gap={4}>
        <Failure error={add.error} />
        <SelectField
          label={t('missing.objective')}
          placeholder={t('missing.objective')}
          labels={{ empty: t('missing.none') }}
          required
          value={objective.id}
          onValueChange={(id) => {
            setChosen(id);
            setWritten({});
            goTo(1);
            add.reset();
          }}
          options={options.map(({ objective: { id, title } }) => ({ value: id, label: title }))}
        />
        <Text tone="muted">
          {t('form.checkpointsHelp', { target: amount(objective, objective.target ?? 0) })}
        </Text>
        <StepDialogFields keepColumns>
          {shown.map((period) => (
            <FormField
              key={`${objective.id}-${period.key}`}
              type="number"
              min={0}
              step={1}
              label={periodName(period)}
              optionalLabel={t('optionalMark')}
              placeholder={t('form.expectedPlaceholder')}
              errorMessages={{ badInput: range }}
              error={isWrong(period) ? range : undefined}
              value={valueOf(period)}
              onChange={(event) => {
                const { value } = event.target;
                setWritten((now) => ({ ...now, [period.key]: value }));
              }}
            />
          ))}
        </StepDialogFields>
        <Pagination {...pagination} />
      </Stack>
    </Dialog>
  );
}
