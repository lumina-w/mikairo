import { isVisionView, type VisionView } from '@/features/vision/filter-matches';

const VIEW_KEY = 'kairo.visionView';

/** The view the vision was last seen in on this device; the board until one is chosen. */
export function storedVisionView(): VisionView {
  try {
    const stored = localStorage.getItem(VIEW_KEY);
    return isVisionView(stored) ? stored : 'board';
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
