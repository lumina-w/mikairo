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

/** Opens the form of an address over the current screen. */
export function useOpenForm() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (form: string) => {
    const state: FormDialogState = { form, pushed: true };
    void navigate({ pathname, search }, { state });
  };
}
