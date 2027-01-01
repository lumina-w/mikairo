import { screen, waitFor, within } from '@testing-library/react';
import { createInstance } from 'i18next';
import { HttpResponse } from 'msw';
import { type ComponentType, Suspense } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Route, type RouteObject, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { routes } from '@/app/routing/router';
import { periodEndOf, periodStartOf } from '@/features/goals/goal-periods';
import type { Goal } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { i18n, i18nOptions } from '@/shared/i18n/i18n';
import { todayIn } from '@/shared/lib/dates';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

// The route starts the i18n of the app, which would replace the one of the tests.
vi.mock('@/shared/i18n/i18n', async (original) => ({
  ...(await original<typeof import('@/shared/i18n/i18n')>()),
  initI18n: () => Promise.resolve(),
}));

const server = setupMockServer();

const routeOf = (path: string, list: RouteObject[] = routes): RouteObject | undefined => {
  for (const route of list) {
    const found = route.path === path ? route : routeOf(path, route.children ?? []);
    if (found) return found;
  }
  return undefined;
};

/** The page of a route with only the texts the route loads; any other never arrives. */
async function openWithItsTexts(path: string, address = path) {
  const load = vi.spyOn(i18n, 'loadNamespaces').mockResolvedValue(undefined);
  const lazy = routeOf(path)?.lazy as () => Promise<{ Component: ComponentType }>;
  const { Component } = await lazy();
  const loaded = ['common', 'errors', ...load.mock.calls.flatMap(([names]) => names)];
  load.mockRestore();
  const own = createInstance();
  await own.use({ type: 'backend', init: () => undefined, read: () => undefined }).init({
    ...i18nOptions,
    lng: 'es',
    ns: loaded,
    resources: {
      es: Object.fromEntries(loaded.map((name) => [name, i18n.getResourceBundle('es', name)])),
    },
  });
  return renderUi(
    <I18nextProvider i18n={own}>
      <Suspense fallback={<p>Faltan textos</p>}>
        <Routes>
          <Route path={path} element={<Component />} />
        </Routes>
      </Suspense>
    </I18nextProvider>,
    { route: address },
  );
}

beforeEach(() => {
  mockSession.signedIn = true;
});

it('opens the summary and the value sheet with the texts the route of Goals loads', async () => {
  const [base] = example<Goal[]>('listGoals');
  const start = periodStartOf(
    'monthly',
    todayIn(example<components['schemas']['User']>('getMe').timezone),
    0,
  );
  const end = periodEndOf('monthly', start);
  const goal: Goal = {
    ...base!,
    status: 'active',
    period_start: start,
    period_end: end,
    first_day: start,
    deadline: end,
    metrics: [{ ...base!.metrics[0]!, kind: 'outcome', process_source: null }],
  };
  server.use(
    http.get('/goals/locks', () => HttpResponse.json([])),
    http.get('/goals', () => HttpResponse.json([goal])),
    http.get('/goals/{id}', () => HttpResponse.json(goal)),
  );
  const { user } = await openWithItsTexts('/goals');
  await user.click(await screen.findByRole('button', { name: goal.title }));
  const dialog = await screen.findByRole('dialog', { name: goal.title });
  expect(screen.queryByText('Faltan textos')).not.toBeInTheDocument();

  await user.click(within(dialog).getByRole('tab', { name: 'Métricas' }));
  await user.click(within(dialog).getByRole('button', { name: /^Registrar avance/ }));
  expect(await screen.findByRole('dialog', { name: /^Añadir un valor/ })).toBeInTheDocument();
  expect(screen.queryByText('Faltan textos')).not.toBeInTheDocument();
});

it('opens the tabs and a summary with the texts the route of a goal loads', async () => {
  const [base] = example<Goal[]>('listGoals');
  const [objective] = example<components['schemas']['Vision']>('getVision').objectives;
  const { id, title } = objective!;
  const goal: Goal = { ...base!, objective: { id, title } };
  server.use(
    http.get('/goals/locks', () => HttpResponse.json([])),
    http.get('/goals', () => HttpResponse.json([goal])),
    http.get('/goals/{id}', () => HttpResponse.json(goal)),
  );
  const { user } = await openWithItsTexts('/goals/:id', `/goals/${goal.id}?tab=summary`);
  await user.click(await screen.findByRole('link', { name: new RegExp(title) }));
  const dialog = await screen.findByRole('dialog', { name: title });
  expect(screen.queryByText('Faltan textos')).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  for (const name of ['Métricas', 'Hábitos', 'Plan', 'Cierre']) {
    await user.click(screen.getByRole('tab', { name }));
    expect(screen.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Faltan textos')).not.toBeInTheDocument();
  }
});
