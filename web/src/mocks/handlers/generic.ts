import { http as rawHttp, HttpResponse, type RequestHandler } from 'msw';
import { env, type MockModule } from '@/app/env/env';
import examples from '@/mocks/examples.gen.json';

type Examples = Record<
  string,
  { method: string; path: string; responses: Record<string, unknown> }
>;

/** Module of a contract path, used by VITE_MOCKS to turn groups on. */
export function moduleOf(path: string): MockModule | null {
  const map: [string, MockModule][] = [
    ['/auth/', 'auth'],
    ['/me', 'me'],
    ['/categories', 'categories'],
    ['/habits', 'habits'],
    ['/reminders', 'habits'],
    // The life-area tree, labels, goals and backlogs answer from the stateful `habits` handlers.
    ['/life-areas', 'habits'],
    ['/subcategories', 'habits'],
    ['/labels', 'habits'],
    ['/goals', 'habits'],
    ['/goal-metrics', 'habits'],
    ['/vision', 'habits'],
    ['/objective', 'habits'],
    ['/checkpoints', 'habits'],
    ['/task', 'habits'],
    ['/savings', 'habits'],
    ['/backlog-', 'habits'],
    ['/stopwatch-runs', 'focus'],
    ['/logs', 'logs'],
    ['/today', 'today'],
    ['/week', 'week'],
    ['/calendar/series', 'integrations'],
    ['/calendar/events', 'integrations'],
    ['/calendar/', 'calendar'],
    ['/sync/', 'sync'],
    ['/integrations/', 'integrations'],
    ['/focus/', 'focus'],
    ['/wallet', 'wallet'],
    ['/store/', 'wallet'],
    ['/notifications', 'notifications'],
    ['/milestones', 'milestones'],
    ['/reports', 'reports'],
  ];
  return map.find(([prefix]) => path.startsWith(prefix))?.[1] ?? null;
}

/**
 * One handler per contract operation that answers its documented example, so
 * every screen can be integrated before its backend exists. Stateful handlers
 * registered before these take precedence.
 */
export function exampleHandlers(): { module: MockModule; handler: RequestHandler }[] {
  const result: { module: MockModule; handler: RequestHandler }[] = [];
  for (const entry of Object.values(examples as Examples)) {
    const module = moduleOf(entry.path);
    if (!module) continue;
    const success = Object.entries(entry.responses).find(([status]) => status.startsWith('2'));
    const method = entry.method.toLowerCase() as 'get' | 'post' | 'patch' | 'put' | 'delete';
    const path = `${env.apiBaseUrl}${entry.path.replace(/\{(\w+)\}/g, ':$1')}`;
    result.push({
      module,
      handler: rawHttp[method](path, () =>
        success
          ? HttpResponse.json(structuredClone(success[1]) as Record<string, unknown>, {
              status: Number(success[0]),
            })
          : new HttpResponse(null, { status: 204 }),
      ),
    });
  }
  return result;
}
