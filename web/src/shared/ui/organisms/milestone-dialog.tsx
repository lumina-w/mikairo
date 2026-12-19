import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';
import {
  MilestoneCleanDaysIllustration,
  MilestoneConsolidatedIllustration,
  MilestoneStreakIllustration,
} from '@/shared/ui/atoms/svg.gen';
import { Dialog } from '@/shared/ui/organisms/dialog';

export type MilestoneVariant = 'build' | 'quit' | 'consolidated';
/** R9 by frequency (flow 18): daily habits count days, weekly and biweekly weeks, the rest months. */
export type MilestoneUnit = 'days' | 'weeks' | 'months';

/**
 * Milestone modal (artboards 11a to 11c): the disc scales in once, no
 * confetti or sound. Shown once per milestone; the caller queues several.
 * The consolidated variant's secondary button only closes the modal: the
 * habit is archived with `keep_logging` on, so it keeps counting outside
 * Today (R8; the design's "en Hoy" wording is superseded, design decision 10).
 */
export function MilestoneDialog({
  open,
  variant,
  days,
  unit = 'days',
  habit,
  what,
  nextDays,
  onContinue,
  onViewArchive,
}: {
  open: boolean;
  variant: MilestoneVariant;
  /** The threshold reached, in `unit`. */
  days: number;
  unit?: MilestoneUnit;
  habit: string;
  what?: string;
  nextDays?: number | null;
  onContinue: () => void;
  onViewArchive?: () => void;
}) {
  const { t } = useTranslation('milestones');
  const Illustration =
    variant === 'consolidated'
      ? MilestoneConsolidatedIllustration
      : variant === 'quit'
        ? MilestoneCleanDaysIllustration
        : MilestoneStreakIllustration;
  const inDays = unit === 'days';
  const count = days;
  const title =
    variant === 'consolidated'
      ? t('consolidated.title', { habit })
      : variant === 'quit'
        ? inDays
          ? t('quit.title', { days, what: what ?? habit })
          : t(`byUnit.${unit}.quitTitle`, { count, what: what ?? habit })
        : inDays
          ? t('build.title', { days, habit })
          : t(`byUnit.${unit}.buildTitle`, { count, habit });
  const body =
    variant === 'consolidated'
      ? t('consolidated.body')
      : variant === 'quit'
        ? t('quit.body')
        : !inDays
          ? t(`byUnit.${unit}.buildBody`, { count })
          : days === 7
            ? t('build.body7')
            : t('build.body', { days });
  const kicker = inDays ? t('kicker', { days }) : t(`byUnit.${unit}.kicker`, { count });
  const next = (value: number) =>
    inDays ? t('next', { days: value }) : t(`byUnit.${unit}.next`, { count: value });

  return (
    <Dialog
      kind="dialog"
      open={open}
      onClose={onContinue}
      hideClose
      title={title}
      footer={
        variant === 'consolidated' ? (
          <>
            <Button variant="secondary" onClick={onContinue}>
              {t('consolidated.keepLoggingArchived')}
            </Button>
            <Button onClick={onViewArchive}>{t('consolidated.viewArchive')}</Button>
          </>
        ) : (
          <Button onClick={onContinue}>{t('continue')}</Button>
        )
      }
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <Illustration className="size-36 animate-milestone-disc [&_.spark]:motion-reduce:hidden" />
        <p className="text-caption font-semibold tracking-wide text-ember-text uppercase">
          {variant === 'consolidated' ? t('kickerConsolidated') : kicker}
        </p>
        <p className="text-sm text-ink-2">{body}</p>
        {variant === 'consolidated' ? (
          <p className="rounded-card bg-sunken p-3 text-left text-sm text-ink">
            <Trans t={t} i18nKey="consolidated.archiveNote" components={{ b: <strong /> }} />
          </p>
        ) : nextDays ? (
          <p className="text-xs text-ink-2">{next(nextDays)}</p>
        ) : null}
      </div>
    </Dialog>
  );
}
