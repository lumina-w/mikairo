import type { RequestHandler } from 'msw';
import { env, type MockModule } from '@/app/env/env';
import { authHandlers } from '@/mocks/handlers/auth';
import { backlogHandlers } from '@/mocks/handlers/backlog';
import { catalogHandlers } from '@/mocks/handlers/catalog';
import { gamificationHandlers } from '@/mocks/handlers/gamification';
import { focusHandlers } from '@/mocks/handlers/focus';
import { exampleHandlers } from '@/mocks/handlers/generic';
import { categoryHabitHandlers } from '@/mocks/handlers/habits';
import { meHandlers } from '@/mocks/handlers/me';
import { offlineHandlers } from '@/mocks/handlers/offline';
import { reportHandlers } from '@/mocks/handlers/reports';
import { routineHandlers } from '@/mocks/handlers/routines';
import { savingsHandlers } from '@/mocks/handlers/savings';
import { syncHandlers } from '@/mocks/handlers/sync';
import { taskHandlers, todayHandlers } from '@/mocks/handlers/tasks';
import { visionHandlers } from '@/mocks/handlers/vision';

/** Stateful handlers by module; the contract example handlers answer everything else. */
const stateful: { module: MockModule; handlers: RequestHandler[] }[] = [
  { module: 'sync', handlers: offlineHandlers },
  { module: 'auth', handlers: authHandlers },
  { module: 'me', handlers: meHandlers },
  { module: 'wallet', handlers: gamificationHandlers },
  { module: 'habits', handlers: categoryHabitHandlers },
  { module: 'habits', handlers: backlogHandlers },
  { module: 'habits', handlers: visionHandlers },
  { module: 'habits', handlers: taskHandlers },
  { module: 'habits', handlers: routineHandlers },
  { module: 'habits', handlers: savingsHandlers },
  { module: 'today', handlers: todayHandlers },
  { module: 'focus', handlers: focusHandlers },
  { module: 'sync', handlers: syncHandlers },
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
