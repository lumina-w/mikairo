import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { NotFoundPage } from '@/app/errors/not-found-page';
import { RouteError } from '@/app/errors/route-error';
import { i18n, initI18n } from '@/shared/i18n/i18n';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { ProviderLink, ResetPasswordLink, VerifyEmailLink } from '@/app/routing/account-links';
import { RequireAuth, RequireGuest, RequireOnboarded } from '@/app/routing/guards';

type PageModule = Record<string, React.ComponentType>;

/**
 * Lazy route: each screen is its own chunk, loaded on first visit together
 * with its translation namespaces, so the screen does not wait for a second
 * round trip after its code arrives.
 */
function page(
  load: () => Promise<PageModule>,
  name: string,
  namespaces: readonly string[] = [],
): Pick<RouteObject, 'lazy'> {
  return {
    lazy: async () => {
      const [module] = await Promise.all([
        load(),
        namespaces.length
          ? initI18n().then(() => i18n.loadNamespaces([...namespaces]))
          : Promise.resolve(),
      ]);
      const Component = module[name];
      if (!Component) throw new Error(`Route component ${name} not found`);
      return { Component };
    },
  };
}

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageSkeleton />,
    children: [
      {
        element: <RequireGuest />,
        children: [
          {
            path: '/login',
            ...page(() => import('@/features/auth/login-page'), 'LoginPage', ['auth']),
          },
          {
            path: '/register',
            ...page(() => import('@/features/auth/register-page'), 'RegisterPage', ['auth']),
          },
          {
            path: '/forgot-password',
            ...page(() => import('@/features/auth/forgot-password-page'), 'ForgotPasswordPage', [
              'auth',
            ]),
          },
          {
            path: '/reset-password',
            ...page(() => import('@/features/auth/reset-password-page'), 'ResetPasswordPage', [
              'auth',
            ]),
          },
        ],
      },
      { path: '/account/verify-email/:key', element: <VerifyEmailLink /> },
      { path: '/account/password/reset/key/:key', element: <ResetPasswordLink /> },
      { path: '/account/password/reset', element: <Navigate to="/forgot-password" replace /> },
      { path: '/account/signup', element: <ProviderLink next="/welcome/preferences" /> },
      { path: '/account/provider/callback', element: <ProviderLink /> },
      {
        path: '/auth/google',
        ...page(() => import('@/features/auth/google-callback-page'), 'GoogleCallbackPage', [
          'auth',
        ]),
      },
      {
        path: '/verify-email',
        ...page(() => import('@/features/auth/verify-email-page'), 'VerifyEmailPage', ['auth']),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/welcome/:step',
            ...page(() => import('@/features/onboarding/onboarding-page'), 'OnboardingPage', [
              'onboarding',
              'habitForm',
              'categories',
              'auth',
            ]),
          },
          {
            path: '/welcome/first-habit/import',
            ...page(() => import('@/features/onboarding/onboarding-page'), 'OnboardingImportPage', [
              'onboarding',
              'habitForm',
              'categories',
              'auth',
            ]),
          },
          {
            element: <RequireOnboarded />,
            children: [
              {
                ...page(() => import('@/app/layout/app-shell'), 'AppShell'),
                children: [
                  { path: '/', element: <Navigate to="/today" replace /> },
                  {
                    path: '/today',
                    ...page(() => import('@/features/today/today-page'), 'TodayPage', [
                      'today',
                      'report',
                      'shop',
                    ]),
                  },
                  {
                    path: '/week/:isoWeek?',
                    ...page(() => import('@/features/week/week-page'), 'WeekPage', [
                      'week',
                      'today',
                    ]),
                  },
                  {
                    path: '/calendar/:param?',
                    ...page(() => import('@/features/calendar/calendar-page'), 'CalendarPage', [
                      'calendar',
                      'week',
                    ]),
                  },
                  {
                    path: '/habits/new',
                    ...page(() => import('@/features/habits/habit-form-page'), 'HabitFormPage', [
                      'habitForm',
                      'categories',
                    ]),
                  },
                  {
                    path: '/habits/:id/edit',
                    ...page(() => import('@/features/habits/habit-form-page'), 'HabitFormPage', [
                      'habitForm',
                      'categories',
                    ]),
                  },
                  {
                    path: '/habits/:id',
                    ...page(
                      () => import('@/features/habits/habit-detail-page'),
                      'HabitDetailPage',
                      ['habitDetail', 'dashboard'],
                    ),
                  },
                  {
                    path: '/categories/:id?',
                    ...page(
                      () => import('@/features/categories/categories-page'),
                      'CategoriesPage',
                      ['categories'],
                    ),
                  },
                  {
                    path: '/sessions',
                    ...page(() => import('@/features/sessions/sessions-page'), 'SessionsPage', [
                      'sessions',
                      'settings',
                    ]),
                  },
                  {
                    path: '/sessions/active',
                    ...page(
                      () => import('@/features/sessions/active-session-page'),
                      'ActiveSessionPage',
                      ['sessions'],
                    ),
                  },
                  {
                    path: '/sessions/manual',
                    ...page(() => import('@/features/sessions/sessions-page'), 'SessionsPage', [
                      'sessions',
                      'settings',
                    ]),
                  },
                  {
                    path: '/sessions/:id/summary',
                    ...page(
                      () => import('@/features/sessions/session-summary-page'),
                      'SessionSummaryPage',
                      ['sessions'],
                    ),
                  },
                  {
                    path: '/dashboard',
                    ...page(() => import('@/features/dashboard/dashboard-page'), 'DashboardPage', [
                      'dashboard',
                    ]),
                  },
                  {
                    path: '/report/:isoWeek',
                    ...page(() => import('@/features/report/report-page'), 'ReportPage', [
                      'report',
                      'dashboard',
                    ]),
                  },
                  {
                    path: '/archive',
                    ...page(() => import('@/features/archive/archive-page'), 'ArchivePage', [
                      'archive',
                    ]),
                  },
                  {
                    path: '/shop',
                    ...page(() => import('@/features/gamification/shop-page'), 'ShopPage', [
                      'shop',
                    ]),
                  },
                  {
                    path: '/settings/*',
                    ...page(() => import('@/features/settings/settings-page'), 'SettingsPage', [
                      'settings',
                      'onboarding',
                      'auth',
                    ]),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
