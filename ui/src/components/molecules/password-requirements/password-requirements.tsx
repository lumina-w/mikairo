import { Check, Circle, X, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text, type TextTone } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type PasswordRequirementStatus = 'failed' | 'met' | 'pending';

export interface PasswordRequirement {
  /** A stable key, such as "length". */
  id: string;
  /** The rule, passed by the product in its language, such as "At least 8 characters". */
  label: string;
  /** Pending until checked, met once true, failed when a submit finds it unmet. */
  status: PasswordRequirementStatus;
}

export interface PasswordRequirementsProps extends Omit<ComponentProps<'ul'>, 'children'> {
  /** The rules of the password, each with its id, its text and its status. */
  requirements: PasswordRequirement[];
  /**
   * The word read before each rule for each status, such as `{ met: 'Met', pending: 'Not met
   * yet', failed: 'Not met' }`, so the status is never told by the icon and colour alone.
   */
  statusLabels: Record<PasswordRequirementStatus, string>;
}

const statuses: Record<PasswordRequirementStatus, { icon: LucideIcon; tone: TextTone }> = {
  failed: { icon: X, tone: 'danger' },
  met: { icon: Check, tone: 'success' },
  pending: { icon: Circle, tone: 'muted' },
};

/**
 * The rules a new password must meet, checked as the person types. Each rule shows its status
 * with an icon, a colour and a word for screen readers; the list is a polite live region, so a
 * rule that changes is read without moving focus. `failed` is for after a submit.
 */
export function PasswordRequirements({
  className,
  requirements,
  statusLabels,
  ...props
}: PasswordRequirementsProps) {
  return (
    <ul
      aria-live="polite"
      className={cn('m-0 flex list-none flex-col gap-1 p-0', className)}
      {...props}
    >
      {requirements.map(({ id, label, status }) => {
        const { icon, tone } = statuses[status];
        return (
          <li key={id} data-status={status}>
            <Text as="span" variant="caption" tone={tone} className="flex items-start gap-1">
              <span key={status} className="flex h-lh shrink-0 animate-fade-in items-center">
                <Icon icon={icon} size="sm" />
              </span>
              <span>
                <VisuallyHidden>{`${statusLabels[status]}: `}</VisuallyHidden>
                {label}
              </span>
            </Text>
          </li>
        );
      })}
    </ul>
  );
}
