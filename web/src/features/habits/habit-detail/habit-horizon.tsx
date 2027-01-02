import { Button, HorizonCard } from '@mikairo/ui';
import { Archive } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { type Habit, useArchiveHabit } from '@/features/habits/use-habits';
import { describeError } from '@/shared/api/describe-error';
import { formatLocalDate } from '@/shared/lib/dates';
import { APPROVAL_PCT } from '@/shared/rules/r3-r4-evaluation';

const shortDate = { day: 'numeric', month: 'short' } as const;

/** The horizon of a habit, with the offer to archive it once it passes (R8). */
export function HabitHorizon({
  habit,
  onError,
}: {
  habit: Habit;
  onError: (message: string) => void;
}) {
  const { t, i18n } = useTranslation('habitDetail');
  const archive = useArchiveHabit();
  const horizon = habit.current_horizon;
  if (!horizon) return null;
  const date = (value: string) => formatLocalDate(value, i18n.language, shortDate);
  return (
    <HorizonCard
      headingLevel={2}
      title={t('page.horizon.title')}
      dates={t('page.range', { start: date(horizon.start_date), end: date(horizon.end_date) })}
      result={horizon.result}
      resultLabel={t(`page.horizon.result.${horizon.result}`)}
      {...(horizon.compliance_pct === null
        ? {}
        : {
            compliance: {
              value: horizon.compliance_pct,
              threshold: APPROVAL_PCT,
              text: t('page.horizon.compliance', {
                value: Math.round(horizon.compliance_pct),
                threshold: APPROVAL_PCT,
              }),
            },
          })}
      {...(horizon.archive_offered_at && habit.status === 'active'
        ? {
            offer: (
              <Button
                type="button"
                variant="secondary"
                icon={Archive}
                {...busy(archive.isPending, t('page.archiveDialog.saving'))}
                onClick={() =>
                  archive.mutate(
                    { id: habit.id, archive: true },
                    { onError: (error) => onError(describeError(error)) },
                  )
                }
              >
                {t('page.horizon.offer')}
              </Button>
            ),
          }
        : {})}
    />
  );
}
