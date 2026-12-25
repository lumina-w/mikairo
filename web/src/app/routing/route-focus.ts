/**
 * Route change focus (accessibility spec): after the first page, every
 * navigation moves focus to the page h1 so screen readers announce the new
 * page. The first load keeps the browser default.
 */
let navigated = false;

export function markNavigated(): void {
  navigated = true;
}

export function shouldFocusHeading(): boolean {
  return navigated;
}
