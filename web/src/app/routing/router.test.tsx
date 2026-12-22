import { isValidElement } from 'react';
import type { RouteObject } from 'react-router';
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
  it.each(['/habits/new', '/habits/:id/edit'])(
    'mounts %s full screen, outside the app shell, for onboarded accounts',
    (path) => {
      const chain = chainTo(path);
      expect(chain.length).toBeGreaterThan(0);
      expect(chain.some(isShell)).toBe(false);
      expect(chain.some(isOnboardedGuard)).toBe(true);
    },
  );

  it('keeps the habit detail inside the app shell', () => {
    expect(chainTo('/habits/:id').some(isShell)).toBe(true);
  });
});
