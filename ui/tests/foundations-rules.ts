// Layout rules of the Foundations pages (owner, 23-12-2026): the page, its tables and its code
// blocks never scroll sideways and no table cell spills its content. The one exception the owner
// accepted is Shadows (its Light and Dark samples beside their values need about 842 px), which
// may scroll below a 1440 px window. Self-contained, so page.evaluate can run it in the browser.

export const foundationsPages = [
  'brand',
  'colors',
  'elevation',
  'iconography',
  'motion',
  'shape',
  'spacing',
  'typography',
].map((name) => `foundations-${name}`);

export function foundationsScrollProblems(): string[] {
  const problems: string[] = [];
  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth + 1)
    problems.push(`the page scrolls sideways (${page.scrollWidth} px in ${page.clientWidth} px)`);
  // A cell spills when something visible inside it reaches past its edges. A hidden measuring
  // element and an example cut off on purpose by an overflow box inside the cell (the fixed-width
  // Don't of Spacing) do not count.
  for (const cell of Array.from(
    document.querySelectorAll<HTMLElement>('.sbdocs-content :is(td, th)'),
  )) {
    if (cell.closest('[data-theme-preview]')) continue;
    const box = cell.getBoundingClientRect();
    const clipped = (element: HTMLElement) => {
      for (
        let parent = element.parentElement;
        parent && parent !== cell;
        parent = parent.parentElement
      )
        if (getComputedStyle(parent).overflowX !== 'visible') return true;
      return false;
    };
    const spilled = Array.from(cell.querySelectorAll<HTMLElement>('*')).find((element) => {
      const inner = element.getBoundingClientRect();
      return (
        inner.width > 0 &&
        (inner.left < box.left - 1 || inner.right > box.right + 1) &&
        getComputedStyle(element).visibility !== 'hidden' &&
        !clipped(element)
      );
    });
    if (spilled)
      problems.push(
        `a table cell spills its content ("${spilled.textContent?.trim().slice(0, 30)}", ${Math.round(
          spilled.getBoundingClientRect().width,
        )} px in ${Math.round(box.width)} px)`,
      );
  }
  const scrolls = (element: Element) =>
    element.scrollWidth > element.clientWidth + 1 &&
    ['auto', 'scroll'].includes(getComputedStyle(element).overflowX);
  for (const table of Array.from(document.querySelectorAll('.sbdocs-content table'))) {
    if (table.closest('[data-theme-preview]')) continue;
    const box = table.parentElement;
    if (!box || !scrolls(box)) continue;
    if (table.querySelector('[data-inline-value]') && window.innerWidth < 1440) continue;
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr > th'))
      .map((header) => header.textContent?.trim())
      .join(' | ');
    problems.push(
      `a table scrolls sideways (${box.scrollWidth} px in ${box.clientWidth} px): ${headers}`,
    );
  }
  for (const block of Array.from(document.querySelectorAll('.sbdocs-content pre'))) {
    const wide = [block, ...Array.from(block.querySelectorAll('*'))].find(scrolls);
    const frame = block.closest('[data-radix-scroll-area-viewport]');
    if (wide || (frame && scrolls(frame)))
      problems.push(`a code block scrolls sideways: "${block.textContent?.trim().slice(0, 40)}"`);
  }
  return problems;
}
