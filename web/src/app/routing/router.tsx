import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AppRoot } from '@/app/layout/app-root';
import { RouteError } from '@/app/errors/route-error';
import { i18n, initI18n } from '@/shared/i18n/i18n';
import { PageLoader } from '@/app/layout/page-loader';
import { ProviderLink, ResetPasswordLink, VerifyEmailLink } from '@/app/routing/account-links';
import { RequireAuth, RequireGuest, RequireOnboarded } from '@/app/routing/guards';
import { OldVisionAddress } from '@/app/routing/vision-address';
import { OpenForm } from '@/app/routing/open-form';
import { WeekRedirect } from '@/app/routing/legacy-redirects';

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
    element: <AppRoot />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageLoader whole />,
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
      { path: '/account/signup', element: <ProviderLink next="/welcome" /> },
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
            // The link of an email change: only the signed-in owner can confirm it (flow 04).
            path: '/confirm-email',
            ...page(() => import('@/features/profile/confirm-email-page'), 'ConfirmEmailPage', [
              'auth',
              'settings',
            ]),
          },
          {
            // A new privacy policy is accepted before the onboarding or the app opens (flow 05).
            ...page(() => import('@/features/privacy/policy-renewal'), 'RequireCurrentPolicy', [
              'settings',
              'auth',
            ]),
            children: [
              {
                path: '/welcome/:step?',
                ...page(() => import('@/features/onboarding/onboarding-page'), 'OnboardingPage', [
                  'onboarding',
                  'auth',
                  'habitForm',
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
                          'habitForm',
                          'habitDetail',
                          'onboarding',
                          'tasks',
                          'routines',
                          'savings',
                          'vision',
                          'goals',
                        ]),
                      },
                      // Calendar absorbs Week (navigation.md): one route for both tabs, so
                      // switching tabs keeps the page; old week links redirect to the Week tab.
                      { path: '/week/:isoWeek?', element: <WeekRedirect /> },
                      {
                        path: '/calendar/:view?/:param?',
                        ...page(() => import('@/features/calendar/calendar-page'), 'CalendarPage', [
                          'calendar',
                          'week',
                          'today',
                        ]),
                      },
                      { path: '/habits/new', element: <OpenForm over="/habits" /> },
                      { path: '/habits/:id/edit', element: <OpenForm over="/habits/:id" /> },
                      {
                        path: '/habits/:id',
                        ...page(
                          () => import('@/features/habits/habit-detail/habit-detail-page'),
                          'HabitDetailPage',
                          // Also the texts of the summaries of a goal and of an objective.
                          [
                            'habitDetail',
                            'categories',
                            'goals',
                            'habitForm',
                            'habitList',
                            'onboarding',
                            'routines',
                            'tasks',
                            'today',
                            'vision',
                          ],
                        ),
                      },
                      {
                        path: '/habits',
                        ...page(
                          () => import('@/features/habits/habit-list/habits-page'),
                          'HabitsPage',
                          ['categories', 'habitForm'],
                        ),
                      },
                      {
                        path: '/labels/:id',
                        ...page(() => import('@/features/labels/label-page'), 'LabelPage', [
                          'categories',
                          'habitForm',
                          'report',
                          'goals',
                          'sessions',
                          'habitDetail',
                        ]),
                      },
                      // Habits absorbs Categories and Archive (navigation.md).
                      {
                        path: '/categories/:id?',
                        element: <Navigate to="/habits?view=area" replace />,
                      },
                      {
                        path: '/sessions',
                        ...page(() => import('@/features/sessions/sessions-page'), 'SessionsPage', [
                          'sessions',
                          'settings',
                          // `today` for its dialogs and `goals` for the plan of a habit in them.
                          'today',
                          'goals',
                          'habitDetail',
                        ]),
                      },
                      {
                        path: '/sessions/setup',
                        ...page(
                          () => import('@/features/sessions/session-setup-page'),
                          'SessionSetupPage',
                          ['sessions', 'habitDetail'],
                        ),
                      },
                      {
                        // The running session is a dialog of the shell, over any screen.
                        path: '/sessions/active',
                        element: <Navigate to="/sessions" replace />,
                      },
                      {
                        path: '/goals',
                        // `today` for its sections and its dialog, `habitForm` for the value sheet.
                        ...page(() => import('@/features/goals/goals-page'), 'GoalsPage', [
                          'goals',
                          'today',
                          'habitForm',
                        ]),
                      },
                      // Forms open over the current screen (FormDialogHost); their address opens
                      // them over the screen they belong to.
                      { path: '/goals/new', element: <OpenForm over="/goals" /> },
                      {
                        path: '/vision',
                        ...page(() => import('@/features/vision/vision-page'), 'VisionPage', [
                          'vision',
                          'goals',
                          'habitDetail',
                          'habitForm',
                          'habitList',
                          'onboarding',
                          'savings',
                          'today',
                        ]),
                      },
                      {
                        path: '/vision/review/:year/:quarter',
                        element: <OpenForm over="/vision?year=:year" />,
                      },
                      {
                        path: '/vision/:year/balance',
                        ...page(() => import('@/features/vision/balance-page'), 'BalancePage', [
                          'vision',
                          'goals',
                          'habitForm',
                          'today',
                        ]),
                      },
                      { path: '/goals/vision/*', element: <OldVisionAddress /> },
                      // Without it `/goals/:id/edit` would take the old address of the cover.
                      { path: '/goals/vision/edit', element: <OldVisionAddress /> },
                      { path: '/vision/edit', element: <OpenForm over="/vision" /> },
                      {
                        path: '/vision/objectives/new',
                        element: <OpenForm over="/vision" />,
                      },
                      {
                        path: '/vision/objectives/:id',
                        ...page(
                          () => import('@/features/vision/objective-detail-page'),
                          'ObjectiveDetailPage',
                          [
                            'vision',
                            'goals',
                            'habitDetail',
                            'habitForm',
                            'habitList',
                            'onboarding',
                            'savings',
                            'today',
                          ],
                        ),
                      },
                      {
                        path: '/vision/objectives/:id/checkpoints/:checkpointId',
                        ...page(
                          () => import('@/features/tasks/checkpoint-tasks-page'),
                          'CheckpointTasksPage',
                          ['tasks', 'vision', 'habitForm'],
                        ),
                      },
                      {
                        path: '/vision/objectives/:id/checkpoints/:checkpointId/routine',
                        ...page(
                          () => import('@/features/routines/checkpoint-routine-page'),
                          'CheckpointRoutinePage',
                          ['routines', 'vision', 'tasks'],
                        ),
                      },
                      {
                        path: '/vision/objectives/:id/savings/:planId',
                        ...page(
                          () => import('@/features/savings/savings-plan-page'),
                          'SavingsPlanPage',
                          ['savings', 'vision', 'goals', 'habitForm'],
                        ),
                      },
                      {
                        path: '/vision/objectives/:id/edit',
                        element: <OpenForm over="/vision/objectives/:id" />,
                      },
                      {
                        path: '/goals/:id',
                        ...page(
                          () => import('@/features/goals/goal-detail-page'),
                          'GoalDetailPage',
                          // Also the texts of the summaries of a habit and of an objective.
                          [
                            'goals',
                            'categories',
                            'habitDetail',
                            'habitForm',
                            'habitList',
                            'onboarding',
                            'routines',
                            'tasks',
                            'today',
                            'vision',
                          ],
                        ),
                      },
                      { path: '/goals/:id/edit', element: <OpenForm over="/goals/:id" /> },
                      {
                        path: '/stopwatch',
                        ...page(
                          () => import('@/features/stopwatch/stopwatch-page'),
                          'StopwatchPage',
                          [
                            'stopwatch',
                            'today',
                            'onboarding',
                            'habitForm',
                            'habitDetail',
                            'routines',
                            'sessions',
                          ],
                        ),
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
                        path: '/reports/:horizon?/:periodStart?',
                        ...page(() => import('@/features/reports/reports-page'), 'ReportsPage', [
                          'report',
                          'onboarding',
                        ]),
                      },
                      { path: '/notifications', element: <OpenForm over="/today" /> },
                      { path: '/archive', element: <Navigate to="/habits?tab=archived" replace /> },
                      {
                        path: '/shop',
                        ...page(() => import('@/features/gamification/shop-page'), 'ShopPage', [
                          'shop',
                        ]),
                      },
                      { path: '/profile', element: <Navigate to="/settings/profile" replace /> },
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
        ],
      },
      { path: '*', ...page(() => import('@/app/errors/not-found-page'), 'NotFoundPage') },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
