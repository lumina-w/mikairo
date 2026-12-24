import { CircleAlert, CircleCheck, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text, type TextTone } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type FieldMessageTone = 'helper' | 'error' | 'success';

export interface FieldMessageProps extends Omit<ComponentProps<'p'>, 'ref'> {
  /** The message, passed by the product in its language. */
  children: string;
  /** `error` is announced as soon as it appears; `helper` carries no icon, since it is no status. */
  tone?: FieldMessageTone;
}

const tones: Record<FieldMessageTone, { icon?: LucideIcon; text: TextTone }> = {
  error: { icon: CircleAlert, text: 'danger' },
  helper: { text: 'muted' },
  success: { icon: CircleCheck, text: 'success' },
};

/**
 * A short message under a field: a hint, an error or a confirmation. A status is never told by
 * colour alone: error and success lead with an icon. An error has `role="alert"`, so a screen
 * reader announces it when it appears.
 */
export function FieldMessage({
  children,
  className,
  tone = 'helper',
  ...props
}: FieldMessageProps) {
  const { icon, text } = tones[tone];
  return (
    <Text
      variant="caption"
      tone={text}
      role={tone === 'error' ? 'alert' : undefined}
      data-tone={tone}
      className={cn('flex animate-fade-in items-start gap-1', className)}
      {...props}
    >
      {icon && (
        // The box is one line high, so the icon stays on the first line when the text wraps.
        <span className="flex h-lh shrink-0 items-center">
          <Icon icon={icon} size="sm" />
        </span>
      )}
      <span>{children}</span>
    </Text>
  );
}
