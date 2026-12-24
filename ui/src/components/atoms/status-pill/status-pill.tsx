import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export type StatusPillTone = 'danger' | 'gold' | 'info' | 'neutral' | 'success' | 'warning';

export interface StatusPillProps {
  /** The status in words, passed by the product in its language, such as "To close". */
  children: ReactNode;
  /**
   * The Lucide icon of the status, drawn before the words and imported from `lucide-react` by the
   * product. A status always shows an icon and words; the icon is decorative, since the words
   * name the status.
   */
  icon: LucideIcon;
  /** The colour role of the status; `neutral` by default. */
  tone?: StatusPillTone;
}

const toneClasses: Record<StatusPillTone, string> = {
  danger: 'bg-danger-subtle text-danger-text',
  gold: 'bg-reward-subtle text-reward-text',
  info: 'bg-info-subtle text-info-text',
  neutral: 'bg-surface-sunken text-fg-muted',
  success: 'bg-success-subtle text-success-text',
  warning: 'bg-warning-subtle text-warning-text',
};

/**
 * A short status in a rounded pill, such as the state of a goal: always an icon and words in
 * semibold. It is text, not a control: the words carry the status, and the tone and the icon
 * repeat it.
 */
export function StatusPill({ children, icon, tone = 'neutral' }: StatusPillProps) {
  return (
    <span
      data-tone={tone}
      className={cn(
        'inline-flex h-(--mk-size-status-pill) flex-none items-center gap-1 rounded-full px-2 text-xs font-(weight:--mk-font-weight-semibold) whitespace-nowrap',
        toneClasses[tone],
      )}
    >
      <Icon icon={icon} size="xs" />
      {children}
    </span>
  );
}
