import { useState } from 'react';
import { cn } from '@/lib/cn';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  /** Extra classes for layout only, such as a margin; never a colour or a size. */
  className?: string;
  /** The person's name, or the start of their email; its initials show without a photo. */
  name: string;
  /** The diameter: `sm` 36 px, `md` 44 px or `lg` 56 px. */
  size?: AvatarSize;
  /** The address of the photo. Left out, or when it cannot load, the initials show. */
  src?: string;
}

const sizeClasses: Record<AvatarSize, string> = {
  sm: 'size-(--mk-size-control-sm) text-xs',
  md: 'size-(--mk-size-control-md) text-sm',
  lg: 'size-(--mk-size-icon-hero) text-lg',
};

/** The first letter of the first and the last word, such as "AT" for "Ana María Torres". */
function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return ends
    .map((word) => Array.from(word ?? '')[0] ?? '')
    .join('')
    .toLocaleUpperCase();
}

/**
 * The person's photo in a circle, or the initials of their name without one. It is decorative: the
 * name is in text next to it, or names the control it sits in.
 */
export function Avatar({ className, name, size = 'md', src }: AvatarProps) {
  // The address that failed, not a flag, so a new photo is tried again.
  const [failed, setFailed] = useState<string>();
  return (
    <span
      aria-hidden="true"
      data-size={size}
      className={cn(
        'inline-flex flex-none items-center justify-center overflow-hidden rounded-full bg-action-subtle font-semibold text-action-text select-none',
        sizeClasses[size],
        className,
      )}
    >
      {src && src !== failed ? (
        <img src={src} alt="" className="size-full object-cover" onError={() => setFailed(src)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}
