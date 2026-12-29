import type { components } from '@/shared/api/schema.gen';

/** To start and In progress are both open (flow 27): only an achieved or dropped one is closed. */
export const isOpen = (status: components['schemas']['ObjectiveStatus']): boolean =>
  status === 'planned' || status === 'active';
