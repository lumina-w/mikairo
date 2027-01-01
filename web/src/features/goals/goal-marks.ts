import type { StatusPillTone } from '@mikairo/ui';
import {
  Archive,
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  Clock,
  type LucideIcon,
  Trophy,
} from 'lucide-react';
import type { standingOf } from '@/features/goals/goal-standing';

/** How each standing of a goal looks, beside its words. */
export const STANDING_MARKS: Record<
  ReturnType<typeof standingOf>['key'],
  { icon: LucideIcon; tone: StatusPillTone }
> = {
  approved: { icon: CircleCheck, tone: 'success' },
  archived: { icon: Archive, tone: 'neutral' },
  due: { icon: Clock, tone: 'warning' },
  failed: { icon: CircleX, tone: 'danger' },
  minimum: { icon: CircleCheck, tone: 'success' },
  notStarted: { icon: CircleDashed, tone: 'neutral' },
  progress: { icon: CircleDot, tone: 'info' },
  rescheduled: { icon: CalendarClock, tone: 'info' },
  target: { icon: Trophy, tone: 'success' },
};
