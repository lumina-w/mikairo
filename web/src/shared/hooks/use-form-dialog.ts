import { useLocation, useNavigate } from 'react-router';

/**
 * A create or edit form open over the current screen. It lives in the state of the history entry,
 * so the screen under it stays mounted, the browser's Back closes it and a reload keeps it.
 */
export interface FormDialogState {
  /** The address of the form, such as `/goals/new?horizon=weekly`. */
  form: string;
  /** Whether opening it added a history entry, which closing it goes back over. */
  pushed: boolean;
}

export function formDialogOf(state: unknown): FormDialogState | undefined {
  if (typeof state !== 'object' || state === null || !('form' in state)) return undefined;
  const { form } = state;
  if (typeof form !== 'string') return undefined;
  return { form, pushed: 'pushed' in state && state.pushed === true };
}

/**
 * Shows another part of the open form, named by its address, in the same history entry: a reload
 * keeps it and Back still closes the form.
 */
export function useShowInForm() {
  const navigate = useNavigate();
  const location = useLocation();
  return (form: string) => {
    const state: FormDialogState = { form, pushed: formDialogOf(location.state)?.pushed ?? false };
    const { pathname, search } = location;
    void navigate({ pathname, search }, { replace: true, state });
  };
}

/** Opens the form of an address over the current screen. */
export function useOpenForm() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (form: string) => {
    const state: FormDialogState = { form, pushed: true };
    void navigate({ pathname, search }, { state });
  };
}
