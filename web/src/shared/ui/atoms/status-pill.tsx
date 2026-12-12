import {
  AlertTriangle,
  CheckCheck,
  Check,
  Circle,
  Clock,
  CloudOff,
  Minus,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

/** Day or period status of a habit (HabitCard status table). */
export type HabitStatus =
  'pending' | 'in-progress' | 'min-met' | 'goal-met' | 'missed' | 'protected';
export type PillKind = HabitStatus | 'pending-sync' | 'at-risk';

const config: Record<PillKind, { icon: LucideIcon; className: string; labelKey: string }> = {
  pending: { icon: Circle, className: 'bg-sunken text-ink-2', labelKey: 'status.pending' },
  'in-progress': {
    icon: Clock,
    className: 'bg-primary-soft text-primary-soft-text',
    labelKey: 'status.inProgress',
  },
  'min-met': {
    icon: Check,
    className: 'bg-success-soft text-success-text',
    labelKey: 'status.minMet',
  },
  'goal-met': {
    icon: CheckCheck,
    className: 'bg-achieve text-achieve-on',
    labelKey: 'status.goalMet',
  },
  missed: { icon: Minus, className: 'bg-sunken text-ink-2', labelKey: 'status.missed' },
  protected: {
    icon: Shield,
    className: 'bg-gold-soft text-gold-text',
    labelKey: 'status.protected',
  },
  'pending-sync': {
    icon: CloudOff,
    className: 'bg-info-soft text-info-text',
    labelKey: 'sync.pendingBadge',
  },
  'at-risk': {
    icon: AlertTriangle,
    className: 'bg-warning-soft text-warning-text',
    labelKey: 'status.atRisk',
  },
};

/** 24 px pill with icon plus text (never color alone). */
export function StatusPill({
  kind,
  label,
  className,
}: {
  kind: PillKind;
  label?: string;
  className?: string;
}) {
  const { t } = useTranslation('common');
  const { icon: Icon, className: tone, labelKey } = config[kind];
  return (
    <span
      className={cn(
        'inline-flex h-6 flex-none items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
      {label ?? t(labelKey)}
    </span>
  );
}
