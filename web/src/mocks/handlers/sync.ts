import { HttpResponse } from 'msw';
import { http } from '@/mocks/http';
import { gamificationDb } from '@/mocks/handlers/gamification';
import { mockDb, pushReading } from '@/mocks/handlers/habits';
import { pushMark } from '@/mocks/routine-store';
import { saveMockMovement } from '@/mocks/savings-store';
import { saveMockReading } from '@/mocks/measure-store';
import { pushTick } from '@/mocks/task-store';

/**
 * Sync mocks: every pushed operation is applied (the server version is the
 * pushed data); the first pull returns the mock habits and period results. Enough to exercise the offline flow
 * end to end before the backend exists.
 */
export const syncHandlers = [
  http.post('/sync/push', async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      results: body.operations.map((operation, index) => {
        const data = operation.data as { id: string; habit?: string };
        if (operation.entity === 'metric_reading')
          return {
            index,
            entity: operation.entity,
            id: data.id,
            errors: null,
            clock_skew: false,
            ...pushReading(operation.op, data),
          };
        if (operation.entity === 'task') {
          const task = pushTick(data);
          return {
            index,
            entity: operation.entity,
            id: data.id,
            status: task ? ('applied' as const) : ('rejected' as const),
            code: task ? null : ('not_found' as const),
            errors: null,
            clock_skew: false,
            server_version: task,
          };
        }
        if (operation.entity === 'routine_mark') {
          const mark = pushMark(operation.data as never);
          return {
            index,
            entity: operation.entity,
            id: mark.id,
            status: 'applied' as const,
            code: null,
            errors: null,
            clock_skew: false,
            server_version: mark,
          };
        }
        if (operation.entity === 'objective_reading') {
          const sent = operation.data as unknown as Parameters<typeof saveMockReading>[0];
          return {
            index,
            entity: operation.entity,
            id: sent.id,
            status: 'applied' as const,
            code: null,
            errors: null,
            clock_skew: false,
            server_version: saveMockReading(sent),
          };
        }
        if (operation.entity === 'savings_movement') {
          const sent = operation.data as unknown as Parameters<typeof saveMockMovement>[0];
          const movement = saveMockMovement(sent);
          return {
            index,
            entity: operation.entity,
            id: sent.id,
            status: movement ? ('applied' as const) : ('rejected' as const),
            code: movement ? null : ('savings_balance_negative' as const),
            errors: null,
            clock_skew: false,
            server_version: movement,
          };
        }
        const habit = mockDb.habits.find((h) => h.id === data.habit);
        // An archived habit takes no new logs or sessions.
        const refused = operation.op === 'upsert' && habit?.status === 'archived';
        return {
          index,
          entity: operation.entity,
          id: data.id,
          status: refused ? ('rejected' as const) : ('applied' as const),
          code: refused ? ('habit_archived' as const) : null,
          errors: null,
          clock_skew: false,
          server_version: !refused && operation.op === 'upsert' ? (operation.data as never) : null,
        };
      }),
      cursor: `c${Date.now()}`,
    });
  }),
  // The first pull (no cursor) brings habits, the evaluated period results (R19 offers),
  // milestones and notices (flow 18).
  http.get('/sync/pull', ({ query }) =>
    HttpResponse.json({
      changes: query.get('cursor')
        ? []
        : [
            ...mockDb.habits.map((data) => ({ entity: 'habit' as const, data })),
            ...gamificationDb.periods.map((data) => ({ entity: 'period_result' as const, data })),
            ...gamificationDb.milestones.map((data) => ({ entity: 'milestone' as const, data })),
            ...gamificationDb.notifications.map((data) => ({
              entity: 'notification' as const,
              data,
            })),
          ].map((change, index) => ({
            entity: change.entity,
            id: change.data.id,
            op: 'upsert' as const,
            change_seq: index + 1,
            data: { ...change.data } as never,
          })),
      next_cursor: `c${Date.now()}`,
      has_more: false,
    }),
  ),
];
