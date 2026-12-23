import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router';

// The Toaster loads after the first screen: its close button pulls the library Tooltip, which the
// first load does not need (bundle budget). Toasts raised before it mounts wait in its store.
const AppToaster = lazy(() =>
  import('@/app/layout/app-toaster').then((module) => ({ default: module.AppToaster })),
);

/** The root of every route: the screen plus the library Toaster, rendered once for the whole app. */
export function AppRoot() {
  return (
    <>
      <Outlet />
      <Suspense fallback={null}>
        <AppToaster />
      </Suspense>
    </>
  );
}
