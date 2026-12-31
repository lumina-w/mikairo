import { Navigate, useLocation, useParams } from 'react-router';
import type { FormDialogState } from '@/shared/hooks/use-form-dialog';

/**
 * The address of a form, such as `/goals/new`, opened directly: the screen it belongs to, with the
 * form over it. `over` may name parameters of the address, such as `/goals/:id`.
 */
export function OpenForm({ over }: { over: string }) {
  const { pathname, search } = useLocation();
  const params = useParams();
  const state: FormDialogState = { form: pathname + search, pushed: false };
  const screen = over.replace(/:(\w+)/g, (_, name: string) => params[name] ?? '');
  return <Navigate to={screen} replace state={state} />;
}
