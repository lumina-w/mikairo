import { useLocation, useNavigate } from 'react-router';
import { useMilestoneQueue } from '@/features/gamification/use-milestones';
import { useOnline } from '@/shared/hooks/use-online';
import { MilestoneDialog } from '@/shared/ui/organisms/milestone-dialog';

/**
 * Global milestone modal (11a to 11c): one unseen milestone at a time, oldest
 * first; each is marked seen when closed so it shows once. Held back while a
 * focus session runs full screen.
 */
export function MilestoneQueue() {
  const online = useOnline();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { queue, markSeen } = useMilestoneQueue(online);
  const current = queue[0];
  if (!current || !online || pathname === '/sessions/active') return null;
  const { milestone, variant, nextDays } = current;
  return (
    <MilestoneDialog
      key={milestone.id}
      open
      variant={variant}
      days={milestone.threshold}
      unit={milestone.threshold_unit}
      habit={milestone.habit_title}
      nextDays={nextDays}
      onContinue={() => markSeen(milestone.id)}
      onViewArchive={() => {
        markSeen(milestone.id);
        void navigate('/habits?tab=archived');
      }}
    />
  );
}
