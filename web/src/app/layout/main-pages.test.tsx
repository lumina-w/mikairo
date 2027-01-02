import { screen, waitFor, within } from '@testing-library/react';
import type { ComponentType } from 'react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { CalendarPage } from '@/features/calendar/calendar-page';
import { ShopPage } from '@/features/gamification/shop-page';
import { GoalsPage } from '@/features/goals/goals-page';
import { HabitsPage } from '@/features/habits/habit-list/habits-page';
import { ReportsPage } from '@/features/reports/reports-page';
import { SessionsPage } from '@/features/sessions/sessions-page';
import { SettingsPage } from '@/features/settings/settings-page';
import { StopwatchPage } from '@/features/stopwatch/stopwatch-page';
import { TodayPage } from '@/features/today/today-page';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { env } from '@/app/env/env';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type Schemas = components['schemas'];

const server = setupMockServer();

interface MainPageCase {
  path: string;
  route: string;
  Page: ComponentType;
  title: string;
  /** The button in the title line; none in a page that only shows or measures. */
  creates?: string;
  /** The menu in the title line that changes what the page shows. */
  menu?: string;
}

const pages: MainPageCase[] = [
  { path: '/today', route: '/today', Page: TodayPage, title: 'Hoy', creates: 'Crear hábito' },
  {
    path: '/habits',
    route: '/habits',
    Page: HabitsPage,
    title: 'Hábitos',
    creates: 'Nuevo hábito',
  },
  {
    path: '/goals',
    route: '/goals',
    Page: GoalsPage,
    title: 'Metas',
    creates: 'Crear meta',
  },
  { path: '/calendar/:view?/:param?', route: '/calendar', Page: CalendarPage, title: 'Calendario' },
  {
    path: '/vision',
    route: '/vision',
    Page: VisionPage,
    title: 'Visión',
    creates: 'Añadir objetivo',
  },
  { path: '/sessions', route: '/sessions', Page: SessionsPage, title: 'Sesiones' },
  { path: '/stopwatch', route: '/stopwatch', Page: StopwatchPage, title: 'Cronómetro' },
  {
    path: '/reports/:horizon?/:periodStart?',
    route: '/reports',
    Page: ReportsPage,
    title: 'Reportes',
    menu: 'Tipo de reporte: Semanal',
  },
  { path: '/shop', route: '/shop', Page: ShopPage, title: 'Tienda de monedas' },
  { path: '/settings/*', route: '/settings', Page: SettingsPage, title: 'Ajustes' },
];

function open({ path, route, Page }: MainPageCase, at = route) {
  return renderUi(
    <Routes>
      <Route path={path} element={<Page />} />
      <Route path="*" element={null} />
    </Routes>,
    { route: at },
  );
}

const pageOf = (title: string) => {
  const found = pages.find((page) => page.title === title);
  if (!found) throw new Error(`No main page is called ${title}`);
  return found;
};

async function headerOf(title: string) {
  const heading = await screen.findByRole('heading', { level: 1, name: title });
  const header = heading.closest<HTMLElement>('[data-part="header"]');
  if (!header) throw new Error(`${title} is not built with PageTemplate`);
  return { heading, header };
}

/** One drawing, one title, one explanation and one button, never repeated in the title line. */
async function expectEmpty(page: string, title: string, action: string) {
  const heading = await screen.findByRole('heading', { level: 2, name: title });
  const empty = heading.closest<HTMLElement>('[data-size="page"]');
  if (!empty) throw new Error(`"${title}" is not an EmptyState of page size`);
  expect(heading.nextElementSibling?.textContent).toBeTruthy();
  expect(within(empty).getAllByRole('button')).toHaveLength(1);
  expect(within(empty).getByRole('button', { name: action })).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByRole('button', { name: action })).toHaveLength(1));
  const { header } = await headerOf(page);
  expect(within(header).queryByRole('button')).not.toBeInTheDocument();
}

beforeEach(async () => {
  mockSession.signedIn = true;
  await db.habits.clear();
});

describe('every main page follows the page rules of PageTemplate', () => {
  it.each(pages)('$title names itself, says what it is for and names its tab', async (page) => {
    open(page);
    const { heading } = await headerOf(page.title);
    expect(heading.nextElementSibling?.textContent).toBeTruthy();
    expect(document.title).toBe(`${page.title} · ${env.appName}`);
  });

  it.each(pages.filter((page) => page.creates))(
    '$title creates from one primary button in the title line',
    async (page) => {
      open(page);
      const { header } = await headerOf(page.title);
      const button = await within(header).findByRole('button', { name: page.creates });
      const buttons = within(header).getAllByRole('button');
      expect(buttons.filter((each) => each.classList.contains('bg-action'))).toEqual([button]);
      // The section menu goes before it.
      expect(buttons.at(-1)).toBe(button);
    },
  );

  it.each(pages.filter((page) => !page.creates))(
    '$title has no button that creates in the title line',
    async (page) => {
      open(page);
      const { header } = await headerOf(page.title);
      const names = within(header)
        .queryAllByRole('button')
        .map((each) => each.getAttribute('aria-label') ?? each.textContent);
      expect(names.filter((name) => name !== 'Ir a una sección' && name !== page.menu)).toEqual([]);
    },
  );

  it.each(pages.filter((page) => page.title !== 'Hoy'))(
    '$title lists its sections in the title line when it has two or more',
    async (page) => {
      open(page);
      const { heading, header } = await headerOf(page.title);
      const content = () =>
        [...(header.parentElement?.querySelectorAll('h2, h3') ?? [])].filter(
          (title) => !title.closest('[hidden], [data-state=inactive], [data-size=page]'),
        );
      await waitFor(() => {
        const menu = within(header).queryByRole('button', { name: 'Ir a una sección' });
        expect(!!menu).toBe(content().length > 1);
      });
      expect(heading).toBeInTheDocument();
    },
  );
});

describe('an empty main page says what is missing and offers one button', () => {
  it('Today', async () => {
    const today = example<Schemas['Today']>('getToday');
    server.use(
      http.get('/today', () =>
        HttpResponse.json({
          ...today,
          habits: [],
          tasks: [],
          undated_tasks: [],
          savings: [],
          measures: [],
        }),
      ),
    );
    open(pageOf('Hoy'));
    await expectEmpty('Hoy', 'Aún no tienes hábitos', 'Crear hábito');
  });

  it('Habits', async () => {
    server.use(
      http.get('/habits', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    open(pageOf('Hábitos'));
    await expectEmpty('Hábitos', 'Aún no tienes hábitos', 'Nuevo hábito');
  });

  it('Goals', async () => {
    server.use(http.get('/goals', () => HttpResponse.json([])));
    open(pageOf('Metas'));
    await expectEmpty('Metas', 'Sin metas este mes', 'Crear meta');
  });

  it('the Week tab of Calendar', async () => {
    const week = example<Schemas['Week']>('getWeek');
    server.use(http.get('/week', () => HttpResponse.json({ ...week, habits: [] })));
    open(pageOf('Calendario'));
    await expectEmpty('Calendario', 'Sin hábitos esta semana', 'Crear hábito');
  });

  it('the Month tab of Calendar', async () => {
    const month = example<Schemas['CalendarMonth']>('getCalendarMonth');
    server.use(
      http.get('/calendar/month', () =>
        HttpResponse.json({
          ...month,
          days: month.days.map((day) => ({ ...day, due: 0, met: 0, completion_rate: null })),
          habits: [],
        }),
      ),
    );
    open(pageOf('Calendario'), '/calendar/month/2026-11');
    await expectEmpty('Calendario', 'Sin hábitos este mes', 'Crear hábito');
  });

  it('Stopwatch', async () => {
    open(pageOf('Cronómetro'));
    await expectEmpty('Cronómetro', 'Aún no tienes hábitos para medir', 'Crear hábito');
  });

  it('Sessions without calendar habits', async () => {
    open(pageOf('Sesiones'));
    await expectEmpty('Sesiones', 'Aún no tienes hábitos de calendario', 'Crear hábito');
  });
});
