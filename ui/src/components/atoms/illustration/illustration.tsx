import {
  emptyArchiveIllustration,
  emptyDashboardIllustration,
  emptySessionsIllustration,
  emptyTodayIllustration,
  milestoneCleanDaysIllustration,
  milestoneConsolidatedIllustration,
  milestoneStreakIllustration,
  notificationsBlockedIllustration,
  sessionsLockedCalendarIllustration,
  verifyEmailIllustration,
} from '@/assets';
import { cn } from '@/lib/cn';

const sources = {
  'empty-archive': emptyArchiveIllustration,
  'empty-dashboard': emptyDashboardIllustration,
  'empty-sessions': emptySessionsIllustration,
  'empty-today': emptyTodayIllustration,
  'milestone-clean-days': milestoneCleanDaysIllustration,
  'milestone-consolidated': milestoneConsolidatedIllustration,
  'milestone-streak': milestoneStreakIllustration,
  'notifications-blocked': notificationsBlockedIllustration,
  'sessions-locked-calendar': sessionsLockedCalendarIllustration,
  'verify-email': verifyEmailIllustration,
} as const;

export type IllustrationName = keyof typeof sources;
export type IllustrationSize = 'sm' | 'md' | 'lg';

export const illustrationNames = Object.keys(sources) as IllustrationName[];

export interface IllustrationProps {
  className?: string;
  /** The text alternative when the illustration carries meaning; without it the image is decorative. */
  label?: string;
  /** A file of `src/assets/illustrations`, without its extension. */
  name: IllustrationName;
  /** The rendered size: small for inline states, large for empty pages. */
  size?: IllustrationSize;
}

const sizeClasses: Record<IllustrationSize, string> = {
  sm: 'size-18',
  md: 'size-24',
  lg: 'size-30',
};

export function Illustration({ className, label, name, size = 'md' }: IllustrationProps) {
  return (
    <img
      src={sources[name]}
      alt={label ?? ''}
      draggable={false}
      className={cn('block shrink-0 select-none', sizeClasses[size], className)}
    />
  );
}
