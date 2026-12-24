import { render, screen } from '@testing-library/react';
import { isValidElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation, type RouteObject } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RequireOnboarded } from '@/app/routing/guards';
import { routes } from '@/app/routing/router';

/** The routes from the root down to the one with `path`, or an empty list when none has it. */
function chainTo(path: string, list: RouteObject[] = routes): RouteObject[] {
  for (const route of list) {
    if (route.path === path) return [route];
    const below = chainTo(path, route.children ?? []);
    if (below.length) return [route, ...below];
  }
  return [];
}

const isShell = (route: RouteObject) =>
  (route.children ?? []).some((child) => child.path === '/today');
const isOnboardedGuard = (route: RouteObject) =>
  isValidElement(route.element) && route.element.type === RequireOnboarded;

describe('routes', () => {
  it('mounts the stepped habit form full screen, outside the app shell, for onboarded accounts', () => {
    const chain = chainTo('/habits/new');
    expect(chain.length).toBeGreaterThan(0);
    expect(chain.some(isShell)).toBe(false);
    expect(chain.some(isOnboardedGuard)).toBe(true);
  });

  // The edit is a PageTemplate (flow 07), not the full-screen SteppedFormTemplate.
  it.each(['/habits', '/habits/:id', '/habits/:id/edit'])(
    'keeps %s inside the app shell',
    (path) => {
      expect(chainTo(path).some(isShell)).toBe(true);
    },
  );

  it('keeps Calendar and its tabs inside the app shell', () => {
    expect(chainTo('/calendar/:view?/:param?').some(isShell)).toBe(true);
  });

  // Calendar absorbs Week (navigation.md): old week links land on the Week tab.
  it.each([
    ['/week/:isoWeek?', '/week', '/calendar/week'],
    ['/week/:isoWeek?', '/week/2026-11-09', '/calendar/week/2026-11-09'],
  ])('redirects %s from %s to %s', (path, from, to) => {
    const redirect = chainTo(path).at(-1);
    function Where() {
      return <output aria-label="path">{useLocation().pathname}</output>;
    }
    render(
      <MemoryRouter initialEntries={[from]}>
        <Routes>
          <Route path={path} element={redirect?.element} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('path')).toHaveTextContent(to);
  });
});
