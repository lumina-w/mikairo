import { AlertTriangle, Check, Circle, Clock3, Minus, Shield } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type DayStatus =
  | 'met'
  | 'clean'
  | 'logged'
  | 'partial'
  | 'missed'
  | 'relapse'
  | 'protected'
  | 'pending'
  | 'not_due'
  | 'empty';

const dayStatusIcons: Partial<Record<DayStatus, ReactNode>> = {
  met: <Check />,
  clean: <Check />,
  logged: <Check />,
  partial: <Clock3 />,
  missed: <Minus />,
  relapse: <AlertTriangle />,
  protected: <Shield />,
  pending: <Circle />,
  not_due: undefined,
};

export interface DayStatusMarkProps {
  status: DayStatus;
  size?: 'sm' | 'md';
  className?: string;
}

export function DayStatusMark({ status, size = 'md', className }: DayStatusMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mk-day-status',
        `mk-day-status--${status}`,
        `mk-day-status--${size}`,
        className,
      )}
    >
      {dayStatusIcons[status]}
    </span>
  );
}

export type StatusTextTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface StatusTextProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTextTone;
  children: ReactNode;
}

export function StatusText({ tone = 'success', className, ...props }: StatusTextProps) {
  return <span className={cn('mk-status-text', `mk-status-text--${tone}`, className)} {...props} />;
}

export function UnreadIndicator({ label, className }: { label?: string; className?: string }) {
  return (
    <span
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('mk-unread-indicator', className)}
      role={label ? 'img' : undefined}
    />
  );
}

export function StreakPill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('mk-streak-pill', className)}>{children}</span>;
}

export function TransactionAmount({
  positive,
  value,
  className,
}: {
  positive: boolean;
  value: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'mk-transaction-amount',
        positive && 'mk-transaction-amount--positive',
        className,
      )}
    >
      {positive ? '+' : '−'}
      {value}
    </span>
  );
}

export type IconBadgeTone =
  'neutral' | 'primary' | 'success' | 'gold' | 'info' | 'ember' | 'danger';

export interface IconBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: IconBadgeTone;
  children: ReactNode;
}

export function IconBadge({ tone = 'primary', className, ...props }: IconBadgeProps) {
  return <span className={cn('mk-icon-badge', `mk-icon-badge--${tone}`, className)} {...props} />;
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('mk-pill', className)}>{children}</span>;
}
