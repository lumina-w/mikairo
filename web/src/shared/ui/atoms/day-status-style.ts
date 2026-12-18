import { AlertTriangle, Check, Circle, Clock, Minus, Shield, type LucideIcon } from 'lucide-react';
import type { components } from '@/shared/api/schema.gen';

export type DayStatus = components['schemas']['DayStatus'];

/** Day status of the views (R3, R4, R19): icon, color and the common status label key. Never color alone. */
export const dayStatusStyle: Record<
  DayStatus,
  { icon: LucideIcon | null; className: string; labelKey: string }
> = {
  met: { icon: Check, className: 'bg-success text-success-on', labelKey: 'status.minMet' },
  clean: { icon: Check, className: 'bg-success text-success-on', labelKey: 'status.cleanDay' },
  logged: {
    icon: Check,
    className: 'bg-success-soft text-success-text',
    labelKey: 'status.doneToday',
  },
  partial: {
    icon: Clock,
    className: 'bg-primary-soft text-primary-soft-text',
    labelKey: 'status.inProgress',
  },
  missed: { icon: Minus, className: 'bg-sunken text-ink-2', labelKey: 'status.missed' },
  relapse: {
    icon: AlertTriangle,
    className: 'bg-danger-soft text-danger-text',
    labelKey: 'status.relapse',
  },
  protected: {
    icon: Shield,
    className: 'bg-gold-soft text-gold-text',
    labelKey: 'status.protected',
  },
  pending: {
    icon: Circle,
    className: 'border-1.5 border-ink-3 text-ink-3',
    labelKey: 'status.pendingToday',
  },
  not_due: { icon: null, className: 'text-ink-3', labelKey: 'status.notScheduled' },
  empty: {
    icon: null,
    className: 'border border-dashed border-border',
    labelKey: 'status.scheduled',
  },
};
