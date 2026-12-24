import {
  emptyArchiveIllustration,
  emptyDashboardIllustration,
  emptySessionsIllustration,
  emptyTodayIllustration,
  milestoneCleanDaysIllustration,
  milestoneConsolidatedIllustration,
  milestoneStreakIllustration,
  notificationsBlockedIllustration,
  offlineIllustration,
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
  offline: offlineIllustration,
  'sessions-locked-calendar': sessionsLockedCalendarIllustration,
  'verify-email': verifyEmailIllustration,
} as const;

export type IllustrationName = keyof typeof sources;
export type IllustrationSize = 'sm' | 'md' | 'lg';

export const illustrationNames = Object.keys(sources) as IllustrationName[];

export interface IllustrationProps {
  /** Extra classes for layout, such as a margin or its alignment; never a width or a height. */
  className?: string;
  /**
   * The text alternative (`alt`) when the drawing carries meaning the text nearby does not; without
   * it `alt` is empty and the image is decorative.
   */
  label?: string;
  /** The drawing: a file of `src/assets/illustrations`, without its extension. */
  name: IllustrationName;
  /** The square it renders in: `sm` 72 px inside a card, `md` 96 px, `lg` 120 px for a full screen. */
  size?: IllustrationSize;
}

const sizeClasses: Record<IllustrationSize, string> = {
  sm: 'size-18',
  md: 'size-24',
  lg: 'size-30',
};

/**
 * One drawing of `src/assets/illustrations`, as an `img` at a fixed square size. It is decorative
 * unless it gets a `label`, and it cannot be dragged or selected.
 */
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
