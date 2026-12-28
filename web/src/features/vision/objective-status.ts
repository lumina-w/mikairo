import type { Objective } from '@/features/vision/use-vision';

/** Whether an objective still counts: written down or under way, not achieved nor dropped. */
export const isOpen = ({ status }: Pick<Objective, 'status'>): boolean =>
  status === 'planned' || status === 'active';
