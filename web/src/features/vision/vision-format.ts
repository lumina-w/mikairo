import type { LucideIcon } from 'lucide-react';
import {
  Briefcase,
  Compass,
  GraduationCap,
  HeartPulse,
  House,
  Palette,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { metricFormat, useUnitLabel, unitScale } from '@/features/goals/goal-metric-format';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { isOpen } from '@/features/vision/objective-status';
import { nextCheckpoint, periodOf, type VisionPeriod } from '@/features/vision/vision-periods';
import { areaColor } from '@/shared/lib/life-areas';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';

const areaIcons: Record<string, LucideIcon> = {
  health: HeartPulse,
  relationships: Users,
  work: Briefcase,
  education: GraduationCap,
  money: Wallet,
  purpose: Compass,
  leisure: Palette,
  home: House,
};

/** The areas of the life tree with the name, colour and icon the vision shows. */
export function useVisionAreas() {
  const { i18n } = useTranslation();
  const tree = useLifeTree();
  const areas = (tree.data ?? []).map((area) => ({
    key: area.key,
    name: nameIn(area, i18n.language),
    color: areaColor[area.key] ?? ('slate' as const),
    icon: areaIcons[area.key] ?? Target,
  }));
  return {
    areas,
    areaOf: (key: string) =>
      areas.find((area) => area.key === key) ?? {
        key,
        name: '',
        color: areaColor[key] ?? ('slate' as const),
        icon: areaIcons[key] ?? Target,
      },
  };
}

type Measured = Pick<Objective, 'currency' | 'unit'>;

/** The words every view of an objective shares: its amounts, its pace and its periods. */
export function useVisionText() {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const unitOf = useUnitLabel();
  const locale = i18n.language;
  const amount = (objective: Measured, value: number) => {
    if (!objective.unit) return String(value);
    const measure = { unit: objective.unit, currency: objective.currency };
    const unit = unitOf(measure);
    const written = new Intl.NumberFormat(locale, metricFormat(measure)).format(
      value / unitScale(measure),
    );
    return unit ? `${written} ${unit}` : written;
  };
  const month = (date: string) => formatLocalDate(date, locale, { month: 'long' });
  const percent = (value: number) => formatPercent(value / 100, locale);
  const periodName = (period: Pick<VisionPeriod, 'number' | 'span'> | undefined) =>
    period ? t(`period.${period.span}.${period.number}` as 'period.quarter.1') : '';
  return {
    amount,
    /** When it ends, in short, for its card. */
    deadline: (objective: Pick<Objective, 'deadline'>) =>
      t('card.deadline', { month: month(objective.deadline) }),
    percent,
    periodName,
    checkpointName: (checkpoint: Pick<Checkpoint, 'period_start' | 'span'>) =>
      periodName(periodOf(checkpoint)),
    figure: (objective: Objective) =>
      objective.target === null
        ? undefined
        : t('card.figure', {
            value: amount(objective, objective.current_value ?? objective.start_value ?? 0),
            target: amount(objective, objective.target),
          }),
    /** What an open objective expects next and by when, while its year has not ended. */
    next: (objective: Objective, today: LocalDate) => {
      if (!isOpen(objective.status) || `${objective.year}-12-31` < today) return undefined;
      if (objective.checkpoints.length === 0) return t('card.noCheckpoints');
      const checkpoint = nextCheckpoint(objective.checkpoints, today);
      if (!checkpoint) return undefined;
      const what =
        checkpoint.expected_value === null
          ? checkpoint.expected_text || periodName(periodOf(checkpoint))
          : amount(objective, checkpoint.expected_value);
      const date = formatLocalDate(checkpoint.period_end, locale, {
        day: 'numeric',
        month: 'long',
      });
      return t('card.next', { what, date });
    },
    pace: (objective: Pick<Objective, 'expected_pct' | 'progress_pct' | 'status'>) =>
      objective.status === 'active'
        ? t('card.pace', {
            progress: percent(objective.progress_pct),
            expected: percent(objective.expected_pct),
          })
        : objective.status === 'planned' && objective.progress_pct === 0
          ? t('card.planned')
          : t('card.progress', { progress: percent(objective.progress_pct) }),
  };
}
