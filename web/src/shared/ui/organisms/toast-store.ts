import { create } from 'zustand';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  coins?: number;
  action?: { label: string; onAction: () => void };
}

interface ToastState {
  current: Toast | null;
  show: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id?: number) => void;
}

let nextId = 1;

/** One toast at a time: a new toast replaces the current one (Feedback spec). */
export const useToastStore = create<ToastState>((set, get) => ({
  current: null,
  show: (toast) => set({ current: { ...toast, id: nextId++ } }),
  dismiss: (id) => {
    if (id === undefined || get().current?.id === id) set({ current: null });
  },
}));

export const toast = {
  show: (toast: Omit<Toast, 'id'>) => useToastStore.getState().show(toast),
  success: (message: string, extra: Partial<Omit<Toast, 'id' | 'message' | 'tone'>> = {}) =>
    useToastStore.getState().show({ message, tone: 'success', ...extra }),
  info: (message: string) => useToastStore.getState().show({ message, tone: 'info' }),
  warning: (message: string) => useToastStore.getState().show({ message, tone: 'warning' }),
  error: (message: string) => useToastStore.getState().show({ message, tone: 'error' }),
};
