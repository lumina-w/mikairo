import type { RequestHandler } from 'msw';
import { env, type MockModule } from '@/app/env/env';
import { authHandlers } from './auth';
import { catalogHandlers } from './catalog';
import { dashboardHandlers } from './dashboard';
import { gamificationHandlers } from './gamification';
import { exampleHandlers } from './generic';
import { categoryHabitHandlers } from './habits';
import { meHandlers } from './me';
import { reportHandlers } from './reports';
import { syncHandlers } from './sync';

/** Stateful handlers by module; the contract example handlers answer everything else. */
const stateful: { module: MockModule; handlers: RequestHandler[] }[] = [
  { module: 'auth', handlers: authHandlers },
  { module: 'me', handlers: meHandlers },
  { module: 'wallet', handlers: gamificationHandlers },
  { module: 'habits', handlers: categoryHabitHandlers },
  { module: 'sync', handlers: syncHandlers },
  { module: 'dashboard', handlers: dashboardHandlers },
  { module: 'reports', handlers: reportHandlers },
  { module: 'catalog', handlers: catalogHandlers },
];

export function activeHandlers(): RequestHandler[] {
  return [
    ...stateful.filter((group) => env.isMocked(group.module)).flatMap((group) => group.handlers),
    ...exampleHandlers()
      .filter((entry) => env.isMocked(entry.module))
      .map((entry) => entry.handler),
  ];
}

export function allHandlers(): RequestHandler[] {
  return [
    ...stateful.flatMap((group) => group.handlers),
    ...exampleHandlers().map((entry) => entry.handler),
  ];
}
