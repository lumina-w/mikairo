import {
  AlertTriangle,
  Check,
  CheckCheck,
  Circle,
  Clock3,
  CloudOff,
  Minus,
  Shield,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type HabitStatus =
  | 'pending'
  | 'in-progress'
  | 'min-met'
  | 'goal-met'
  | 'missed'
  | 'protected'
  | 'pending-sync'
  | 'at-risk';

const statusIcons: Record<HabitStatus, ReactNode> = {
  pending: <Circle />,
  'in-progress': <Clock3 />,
  'min-met': <Check />,
  'goal-met': <CheckCheck />,
  missed: <Minus />,
  protected: <Shield />,
  'pending-sync': <CloudOff />,
  'at-risk': <AlertTriangle />,
};

export interface StatusPillProps {
  status: HabitStatus;
  label: string;
  className?: string;
}

export function StatusPill({ status, label, className }: StatusPillProps) {
  return (
    <span className={cn('mk-status-pill', `mk-status-pill--${status}`, className)}>
      <span aria-hidden="true" className="mk-status-pill__icon">
        {statusIcons[status]}
      </span>
      <span>{label}</span>
    </span>
  );
}
