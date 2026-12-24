import { create } from 'zustand';

/**
 * A failure no page owns (a preference the header could not save, a rate limit), shown as an
 * error Banner at the top of the page content by the app shell. A new one replaces the current.
 */
export interface ShellAlert {
  /** Tells alerts apart, so one can be cleared without touching another. */
  key: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
  /** The action stays disabled until this instant (epoch ms), saying why in `waitReason`. */
  availableAt?: number;
  waitReason?: string;
}

interface ShellAlertState {
  alert: ShellAlert | null;
  show: (alert: ShellAlert) => void;
  clear: (key?: string) => void;
}

export const useShellAlert = create<ShellAlertState>((set, get) => ({
  alert: null,
  show: (alert) => set({ alert }),
  clear: (key) => {
    if (key === undefined || get().alert?.key === key) set({ alert: null });
  },
}));

export const shellAlert = {
  show: (alert: ShellAlert) => useShellAlert.getState().show(alert),
  clear: (key?: string) => useShellAlert.getState().clear(key),
};
