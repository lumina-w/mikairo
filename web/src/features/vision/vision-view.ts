import type { VisionView } from '@/features/vision/filter-matches';

const VIEW_KEY = 'kairo.visionView';

/** The view the vision was last seen in on this device; the board until one is chosen. */
export function storedVisionView(): VisionView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'plan' ? 'plan' : 'board';
  } catch {
    return 'board';
  }
}

export function rememberVisionView(view: VisionView): void {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    /* Storage unavailable: the view lasts while the page is open. */
  }
}
