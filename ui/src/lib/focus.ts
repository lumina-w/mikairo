const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Moves the focus out of an element that is about to leave the page: to the first control after
 * it, else the last one before it, else nowhere. Without it the focus falls to the document and
 * a keyboard user starts over from the top.
 */
export function focusNeighbour(element: HTMLElement) {
  const controls = [...element.ownerDocument.querySelectorAll<HTMLElement>(focusable)].filter(
    (control) =>
      !element.contains(control) &&
      (typeof control.checkVisibility !== 'function' || control.checkVisibility()),
  );
  const isAfter = (control: HTMLElement) =>
    Boolean(element.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING);
  const target = controls.find(isAfter) ?? controls.filter((control) => !isAfter(control)).at(-1);
  if (target) target.focus();
  else (element.ownerDocument.activeElement as HTMLElement | null)?.blur();
}
