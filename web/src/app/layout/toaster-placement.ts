import type { ToasterPlacement } from '@mikairo/ui';
import { create } from 'zustand';

/** Where the one Toaster sits on a phone; the app shell raises it above its bottom nav and mini timer. */
export const useToasterPlacement = create<{
  placement: ToasterPlacement;
  setPlacement: (placement: ToasterPlacement) => void;
}>((set) => ({
  placement: 'edge',
  setPlacement: (placement) => set({ placement }),
}));
