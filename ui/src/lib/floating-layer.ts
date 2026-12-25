/**
 * A layer at the end of the body for what floats over the page, such as a tooltip bubble or a
 * popover panel. It is an absolute box at the start of the document whose transform makes it the
 * containing block of the fixed Radix content, so that content is placed in document coordinates
 * and scrolls with the page on its own, instead of being moved by script after each scroll, where
 * it trails its trigger. Being in the body, no overflow, table cell, card or preview frame clips it.
 */
export function createFloatingLayer(document: Document, zIndex: string): HTMLElement {
  const layer = document.createElement('div');
  layer.setAttribute('data-floating-layer', '');
  Object.assign(layer.style, {
    position: 'absolute',
    insetBlockStart: '0',
    insetInlineStart: '0',
    transform: 'translateZ(0)',
    zIndex,
  });
  document.body.append(layer);
  return layer;
}
